package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	chimiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"school-management-backend/internal/config"
	"school-management-backend/internal/database"
	"school-management-backend/internal/handler"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

func main() {
	cfg := config.Load()

	// Initialize database connection pool
	dbPool, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Database connection error: %v", err)
	}
	defer dbPool.Close()

	// Initialize Repositories
	userRepo := repository.NewUserRepository(dbPool)
	classRepo := repository.NewClassRepository(dbPool)
	attendanceRepo := repository.NewAttendanceRepository(dbPool)
	gradeRepo := repository.NewGradeRepository(dbPool)
	announcementRepo := repository.NewAnnouncementRepository(dbPool)

	// Initialize Services
	authService := service.NewAuthService(userRepo, cfg.JWTSecret)
	userService := service.NewUserService(userRepo, authService)
	classService := service.NewClassService(classRepo, userRepo)
	attendanceService := service.NewAttendanceService(attendanceRepo, classRepo)
	gradeService := service.NewGradeService(gradeRepo, classRepo, userRepo)
	announcementService := service.NewAnnouncementService(announcementRepo)
	statsService := service.NewStatsService(userRepo, classRepo, attendanceRepo, gradeRepo, announcementRepo)

	// Initialize Handlers
	authHandler := handler.NewAuthHandler(authService, userService)
	userHandler := handler.NewUserHandler(userService)
	classHandler := handler.NewClassHandler(classService)
	attendanceHandler := handler.NewAttendanceHandler(attendanceService)
	gradeHandler := handler.NewGradeHandler(gradeService)
	announcementHandler := handler.NewAnnouncementHandler(announcementService)
	statsHandler := handler.NewStatsHandler(statsService)

	// Create router
	r := chi.NewRouter()

	// Global Middleware
	r.Use(chimiddleware.RequestID)
	r.Use(chimiddleware.RealIP)
	r.Use(chimiddleware.Logger)
	r.Use(chimiddleware.Recoverer)
	r.Use(chimiddleware.Timeout(30 * time.Second))

	// CORS Setup
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "*"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Health check
	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		handler.WriteJSON(w, http.StatusOK, map[string]string{
			"status": "healthy",
			"time":   time.Now().UTC().Format(time.RFC3339),
		})
	})

	// API Routes
	r.Route("/api", func(api chi.Router) {
		// Health check
		api.Get("/health", func(w http.ResponseWriter, r *http.Request) {
			handler.WriteJSON(w, http.StatusOK, map[string]string{
				"status": "healthy",
				"time":   time.Now().UTC().Format(time.RFC3339),
			})
		})

		// Public Auth
		api.Post("/auth/login", authHandler.Login)
		api.Post("/auth/register", authHandler.Register)

		// Protected Routes
		api.Group(func(protected chi.Router) {
			protected.Use(middleware.AuthMiddleware(cfg.JWTSecret))

			protected.Get("/auth/me", authHandler.Me)
			protected.Get("/stats", statsHandler.GetStats)

			// Announcements
			protected.Get("/announcements", announcementHandler.ListAnnouncements)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Post("/announcements", announcementHandler.CreateAnnouncement)
			protected.With(middleware.RequireRoles(models.RoleAdmin)).
				Delete("/announcements/{id}", announcementHandler.DeleteAnnouncement)

			// Users
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Get("/users", userHandler.ListUsers)
			protected.Get("/users/{id}", userHandler.GetUser)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Post("/users", userHandler.CreateUser)
			protected.With(middleware.RequireRoles(models.RoleAdmin)).
				Delete("/users/{id}", userHandler.DeleteUser)

			// Classes
			protected.Get("/classes", classHandler.ListClasses)
			protected.Get("/classes/{id}", classHandler.GetClass)
			protected.With(middleware.RequireRoles(models.RoleAdmin)).
				Post("/classes", classHandler.CreateClass)
			protected.With(middleware.RequireRoles(models.RoleAdmin)).
				Delete("/classes/{id}", classHandler.DeleteClass)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Post("/classes/{id}/enroll", classHandler.EnrollStudent)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Delete("/classes/{id}/students/{studentId}", classHandler.RemoveStudent)

			// Attendance
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Get("/attendance", attendanceHandler.GetClassAttendance)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Post("/attendance", attendanceHandler.SaveAttendance)
			protected.Get("/attendance/my", attendanceHandler.GetMyAttendance)
			protected.Get("/attendance/student", attendanceHandler.GetStudentAttendance)

			// Grades
			protected.Get("/grades", gradeHandler.ListGrades)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Post("/grades", gradeHandler.RecordGrade)
			protected.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).
				Delete("/grades/{id}", gradeHandler.DeleteGrade)
		})
	})

	srv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	// Server run context
	serverCtx, serverStopCtx := context.WithCancel(context.Background())

	// Listen for syscall signals
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGHUP, syscall.SIGINT, syscall.SIGTERM, syscall.SIGQUIT)
	go func() {
		<-sig
		log.Println("Shutdown signal received, shutting down gracefully...")
		shutdownCtx, shutdownCancel := context.WithTimeout(serverCtx, 10*time.Second)
		defer shutdownCancel()

		go func() {
			<-shutdownCtx.Done()
			if shutdownCtx.Err() == context.DeadlineExceeded {
				log.Fatal("Graceful shutdown timed out.. forcing exit.")
			}
		}()

		if err := srv.Shutdown(shutdownCtx); err != nil {
			log.Fatalf("Server shutdown failed: %v", err)
		}
		serverStopCtx()
	}()

	log.Printf("School Management Backend server running on port %s", cfg.Port)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Server ListenAndServe error: %v", err)
	}

	<-serverCtx.Done()
	log.Println("Server exiting successfully")
	_ = fmt.Sprint()
}
