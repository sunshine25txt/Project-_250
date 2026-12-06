package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	chimiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"

	"school-management-backend/internal/config"
	"school-management-backend/internal/database"
	"school-management-backend/internal/handler"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stderr, nil)))
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg := config.Load()
	if err := cfg.Validate(); err != nil {
		return err
	}
	pool, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	startup, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	if err := database.Migrate(startup, pool); err != nil {
		return err
	}
	authService := service.NewAuthService(repository.NewUserRepository(pool), cfg)
	if err := authService.BootstrapAdmin(startup); err != nil {
		return err
	}

	server := &http.Server{
		Addr: ":" + cfg.Port, Handler: buildRouter(cfg, pool),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second,
		WriteTimeout: 35 * time.Second, IdleTimeout: 60 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	done := make(chan error, 1)
	go func() { done <- server.ListenAndServe() }()
	slog.Info("server listening", "port", cfg.Port)
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdown); err != nil {
			return err
		}
		if err := <-done; !errors.Is(err, http.ErrServerClosed) {
			return err
		}
		return nil
	}
}

func buildRouter(cfg *config.Config, pool *pgxpool.Pool) http.Handler {
	userRepo := repository.NewUserRepository(pool)
	authService := service.NewAuthService(userRepo, cfg)
	userService := service.NewUserService(userRepo, authService)
	classRepo := repository.NewClassRepository(pool)
	academicRepo := repository.NewAcademicRepository(pool)
	curriculumRepo := repository.NewCurriculumRepository(pool)
	gradeRepo := repository.NewGradeRepository(pool)

	auth := handler.NewAuthHandler(authService, userService)
	accounts := handler.NewAccountHandler(userRepo)
	users := handler.NewUserHandler(userService)
	classes := handler.NewClassHandler(classRepo, curriculumRepo, academicRepo)
	curriculum := handler.NewCurriculumHandler(curriculumRepo, academicRepo, userService)
	attendance := handler.NewAttendanceHandler(service.NewAttendanceService(repository.NewAttendanceRepository(pool)))
	grades := handler.NewGradeHandler(gradeRepo, service.NewGradeService(gradeRepo))
	fees := handler.NewFeeHandler(repository.NewFeeRepository(pool))

	r := chi.NewRouter()
	r.Use(chimiddleware.RequestID, requestLog, chimiddleware.Recoverer, chimiddleware.Timeout(30*time.Second))
	if len(cfg.AllowedOrigins) > 0 {
		r.Use(cors.Handler(cors.Options{
			AllowedOrigins:   cfg.AllowedOrigins,
			AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
			AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-Session-Request"},
			AllowCredentials: true,
			MaxAge:           300,
		}))
	}
	health := func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := pool.Ping(ctx); err != nil {
			handler.WriteError(w, http.StatusServiceUnavailable, "database unavailable")
			return
		}
		handler.WriteJSON(w, http.StatusOK, map[string]string{"status": "healthy"})
	}
	r.Get("/health", health)
	r.Route("/api", func(api chi.Router) {
		api.Use(func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Cache-Control", "no-store")
				w.Header().Set("X-Content-Type-Options", "nosniff")
				r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
				next.ServeHTTP(w, r)
			})
		})
		api.Get("/health", health)
		api.Post("/auth/login", auth.Login)
		api.Post("/auth/register", auth.Register)
		api.Post("/auth/forgot-password", auth.ForgotPassword)
		api.Post("/auth/reset-password", auth.ResetPassword)
		api.Post("/auth/google", auth.GoogleLogin)
		api.Post("/auth/refresh", auth.Refresh)
		api.Post("/auth/logout", auth.Logout)

		api.Group(func(r chi.Router) {
			r.Use(middleware.AuthMiddleware(cfg.JWTSecret, userRepo.AuthenticateSession))
			r.Get("/auth/me", auth.Me)
			r.Put("/auth/me", auth.UpdateMe)
			r.Get("/users/{id}", users.GetUser)
			r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Get("/users", users.ListUsers)

			r.With(middleware.RequireRoles(models.RoleStudent)).Get("/attendance/my", attendance.GetMyAttendance)
			r.Group(func(staff chi.Router) {
				staff.Use(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher))
				staff.Get("/attendance", attendance.GetClassAttendance)
				staff.Post("/attendance", attendance.SaveAttendance)
				staff.Get("/attendance/student", attendance.GetStudentAttendance)
			})
			r.Group(func(admin chi.Router) {
				admin.Use(middleware.RequireRoles(models.RoleAdmin))
				admin.Post("/users", users.CreateUser)
				admin.Put("/users/{id}", users.UpdateUser)
				admin.Patch("/users/{id}", users.UpdateUser)
				admin.Delete("/users/{id}", users.DeleteUser)
				admin.Get("/accounts", accounts.List)
				admin.Patch("/accounts/{id}", accounts.Update)
				admin.Get("/audit", handler.ListAudit(pool))
			})
			classes.RegisterRoutes(r)
			curriculum.RegisterRoutes(r)
			grades.RegisterRoutes(r)
			fees.RegisterRoutes(r)
			handler.RegisterOperationsRoutes(r, pool)
		})
	})
	return r
}

func requestLog(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		started := time.Now()
		response := chimiddleware.NewWrapResponseWriter(w, r.ProtoMajor)
		next.ServeHTTP(response, r)
		slog.InfoContext(r.Context(), "http request", "method", r.Method,
			"route", chi.RouteContext(r.Context()).RoutePattern(), "status", response.Status(),
			"duration_ms", time.Since(started).Milliseconds(), "request_id", chimiddleware.GetReqID(r.Context()))
	})
}
