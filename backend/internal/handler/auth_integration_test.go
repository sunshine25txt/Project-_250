package handler_test

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/config"
	"school-management-backend/internal/database"
	"school-management-backend/internal/handler"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

const authTestPassword = "test-password-2026!"
const authTestSecret = "integration signing key for school-auth tests only"

func TestAuthenticationAndAccountLifecycle(t *testing.T) {
	dsn := os.Getenv("SCHOOL_AUTH_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("SCHOOL_AUTH_TEST_DATABASE_URL is required for PostgreSQL authentication tests")
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	db, err := database.Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err := database.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	suffix := fmt.Sprintf("%d", time.Now().UnixNano())
	adminEmail := "administrator-" + suffix + "@example.test"
	teacherEmail := "teacher-" + suffix + "@example.test"
	studentEmail := "student-" + suffix + "@example.test"
	cfg := &config.Config{
		JWTSecret: authTestSecret, BootstrapAdminName: "Test Administrator",
		BootstrapAdminEmail: adminEmail, BootstrapAdminPassword: authTestPassword,
	}
	users := repository.NewUserRepository(db)
	auth := service.NewAuthService(users, cfg)
	if err := auth.BootstrapAdmin(ctx); err != nil {
		t.Fatal(err)
	}
	// Another test run may already have bootstrapped this disposable database.
	admin, err := users.AuthAccountByEmail(ctx, adminEmail)
	if err != nil {
		t.Fatal(err)
	}
	if admin == nil {
		hash, err := auth.HashPassword(authTestPassword)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(ctx, `INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'admin')`,
			cfg.BootstrapAdminName, adminEmail, hash); err != nil {
			t.Fatal(err)
		}
	}

	authHandler := handler.NewAuthHandler(auth, service.NewUserService(users, auth))
	accountHandler := handler.NewAccountHandler(users)
	router := chi.NewRouter()
	router.Route("/api", func(r chi.Router) {
		r.Post("/auth/login", authHandler.Login)
		r.Post("/auth/register", authHandler.Register)
		r.Post("/auth/refresh", authHandler.Refresh)
		r.Post("/auth/logout", authHandler.Logout)
		r.Post("/auth/forgot-password", authHandler.ForgotPassword)
		r.Post("/auth/reset-password", authHandler.ResetPassword)
		r.Group(func(r chi.Router) {
			r.Use(middleware.AuthMiddleware(cfg.JWTSecret, users.AuthenticateSession))
			r.Get("/auth/me", authHandler.Me)
			r.With(middleware.RequireRoles(models.RoleAdmin)).Get("/accounts", accountHandler.List)
			r.With(middleware.RequireRoles(models.RoleAdmin)).Patch("/accounts/{id}", accountHandler.Update)
			r.With(middleware.RequireRoles(models.RoleTeacher)).Get("/teacher-area", func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(http.StatusNoContent)
			})
		})
	})

	send := func(method, path string, body any, token string, cookie *http.Cookie, status int) *httptest.ResponseRecorder {
		t.Helper()
		var payload bytes.Buffer
		if body != nil {
			if err := json.NewEncoder(&payload).Encode(body); err != nil {
				t.Fatal(err)
			}
		}
		req := httptest.NewRequest(method, "/api"+path, &payload)
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Session-Request", "1")
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		if cookie != nil {
			req.AddCookie(cookie)
		}
		res := httptest.NewRecorder()
		router.ServeHTTP(res, req)
		if res.Code != status {
			t.Fatalf("%s %s returned %d, expected %d: %s", method, path, res.Code, status, res.Body)
		}
		return res
	}

	tokens := func(res *httptest.ResponseRecorder) (string, int, *http.Cookie) {
		t.Helper()
		var result models.LoginResponse
		if err := json.Unmarshal(res.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		cookies := res.Result().Cookies()
		if result.Token == "" || len(cookies) != 1 || !cookies[0].HttpOnly || !cookies[0].Secure ||
			cookies[0].SameSite != http.SameSiteStrictMode || cookies[0].Path != "/api/auth" ||
			strings.Contains(res.Body.String(), cookies[0].Value) {
			t.Fatal("signed-in response did not correctly protect the refresh token")
		}
		return result.Token, result.User.ID, cookies[0]
	}
	login := func(email, password string, status int) *httptest.ResponseRecorder {
		return send(http.MethodPost, "/auth/login", map[string]any{"email": email, "password": password}, "", nil, status)
	}

	adminToken, adminID, _ := tokens(login(adminEmail, authTestPassword, http.StatusOK))
	send(http.MethodPost, "/auth/register", models.CreateUserRequest{
		Name: "Teacher Applicant", Email: teacherEmail, Password: authTestPassword, Role: models.RoleAdmin,
	}, "", nil, http.StatusBadRequest)

	pending := send(http.MethodPost, "/auth/register", models.CreateUserRequest{
		Name: "Teacher Applicant", Email: teacherEmail, Password: authTestPassword, Role: models.RoleTeacher,
	}, "", nil, http.StatusCreated)
	if !strings.Contains(pending.Body.String(), `"pending_approval":true`) || len(pending.Result().Cookies()) != 0 {
		t.Fatal("pending registration did not return the approval state without a session")
	}
	login(teacherEmail, authTestPassword, http.StatusForbidden)
	applicant, err := users.AuthAccountByEmail(ctx, teacherEmail)
	if err != nil || applicant == nil || applicant.Active || applicant.Role != models.RoleStudent {
		t.Fatal("teacher application granted active teacher access")
	}

	studentRequest := send(http.MethodPost, "/auth/register", models.CreateUserRequest{
		Name: "Student Account", Email: studentEmail, Password: authTestPassword,
	}, "", nil, http.StatusCreated)
	if !strings.Contains(studentRequest.Body.String(), `"pending_role":"student"`) || len(studentRequest.Result().Cookies()) != 0 {
		t.Fatal("public student registration must wait for enrollment and approval")
	}
	login(studentEmail, authTestPassword, http.StatusForbidden)
	studentAccount, err := users.AuthAccountByEmail(ctx, studentEmail)
	if err != nil || studentAccount == nil || studentAccount.Active || studentAccount.StudentRequestedAt == nil {
		t.Fatal("public student was active before enrollment")
	}
	studentPath := fmt.Sprintf("/accounts/%d", studentAccount.ID)
	send(http.MethodPatch, studentPath, map[string]any{"approve_student": true}, adminToken, nil, http.StatusConflict)
	var classID int
	if err := db.QueryRow(ctx, `INSERT INTO classes(name,section) VALUES($1,'A') RETURNING id`, "Test Class "+suffix).Scan(&classID); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO enrollments(class_id,student_id) VALUES($1,$2)`, classID, studentAccount.ID); err != nil {
		t.Fatal(err)
	}
	send(http.MethodPatch, studentPath, map[string]any{"approve_student": true}, adminToken, nil, http.StatusOK)
	student, studentID, studentCookie := tokens(login(studentEmail, authTestPassword, http.StatusOK))
	send(http.MethodGet, "/accounts", nil, student, nil, http.StatusForbidden)
	accountPath := fmt.Sprintf("/accounts/%d", applicant.ID)
	send(http.MethodPatch, accountPath, map[string]any{"approve_teacher": true}, student, nil, http.StatusForbidden)
	send(http.MethodGet, "/accounts?status=pending", nil, adminToken, nil, http.StatusOK)
	send(http.MethodPatch, accountPath, map[string]any{"approve_teacher": true}, adminToken, nil, http.StatusOK)
	teacher, _, teacherCookie := tokens(login(teacherEmail, authTestPassword, http.StatusOK))
	send(http.MethodGet, "/teacher-area", nil, teacher, nil, http.StatusNoContent)
	send(http.MethodGet, "/accounts", nil, teacher, nil, http.StatusForbidden)
	send(http.MethodPatch, fmt.Sprintf("/accounts/%d", adminID), map[string]any{"is_active": false}, adminToken, nil, http.StatusConflict)

	rotated, _, newCookie := tokens(send(http.MethodPost, "/auth/refresh", nil, "", studentCookie, http.StatusOK))
	if newCookie.Value == studentCookie.Value {
		t.Fatal("refresh cookie did not rotate")
	}
	send(http.MethodGet, "/auth/me", nil, rotated, nil, http.StatusOK)
	send(http.MethodPost, "/auth/refresh", nil, "", studentCookie, http.StatusUnauthorized)
	send(http.MethodGet, "/auth/me", nil, rotated, nil, http.StatusUnauthorized)
	send(http.MethodPost, "/auth/refresh", nil, "", newCookie, http.StatusUnauthorized)

	send(http.MethodPost, "/auth/logout", nil, "", teacherCookie, http.StatusNoContent)
	send(http.MethodGet, "/auth/me", nil, teacher, nil, http.StatusUnauthorized)

	teacher, _, _ = tokens(login(teacherEmail, authTestPassword, http.StatusOK))
	send(http.MethodPatch, accountPath, map[string]any{"role": models.RoleAdmin}, adminToken, nil, http.StatusOK)
	send(http.MethodGet, "/teacher-area", nil, teacher, nil, http.StatusUnauthorized)
	delegated, _, _ := tokens(login(teacherEmail, authTestPassword, http.StatusOK))
	send(http.MethodGet, "/accounts", nil, delegated, nil, http.StatusOK)
	send(http.MethodPatch, fmt.Sprintf("/accounts/%d", adminID), map[string]any{"is_active": false}, delegated, nil, http.StatusOK)
	send(http.MethodGet, "/accounts", nil, adminToken, nil, http.StatusUnauthorized)

	send(http.MethodPost, "/auth/forgot-password", models.ForgotPasswordRequest{Email: studentEmail}, "", nil, http.StatusServiceUnavailable)
	student, _, studentCookie = tokens(login(studentEmail, authTestPassword, http.StatusOK))
	resetRequest := models.ResetPasswordRequest{Email: studentEmail, OTP: "821604", NewPassword: "a fresh testing password"}
	// Install the same stored representation used after SMTP initiation.
	mac := hmac.New(sha256.New, []byte(authTestSecret))
	if _, err := fmt.Fprintf(mac, "school-reset:%d:%s:%s", studentID, studentEmail, resetRequest.OTP); err != nil {
		t.Fatal(err)
	}
	if saved, err := users.SaveResetCode(ctx, studentID, studentEmail, hex.EncodeToString(mac.Sum(nil))); err != nil || !saved {
		t.Fatalf("save reset code: saved=%v err=%v", saved, err)
	}
	send(http.MethodPost, "/auth/reset-password", resetRequest, "", nil, http.StatusOK)
	send(http.MethodPost, "/auth/reset-password", resetRequest, "", nil, http.StatusBadRequest)
	send(http.MethodPost, "/auth/refresh", nil, "", studentCookie, http.StatusUnauthorized)
	send(http.MethodGet, "/auth/me", nil, student, nil, http.StatusUnauthorized)
	login(studentEmail, authTestPassword, http.StatusUnauthorized)
	login(studentEmail, resetRequest.NewPassword, http.StatusOK)

	var logged bool
	if err := db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM audit_logs WHERE actor_id=$1 AND entity_id=$2
		AND action='account.teacher_approved')`, adminID, applicant.ID).Scan(&logged); err != nil || !logged {
		t.Fatalf("teacher approval missing from audit trail: %v", err)
	}
}
