package middleware

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"school-management-backend/internal/models"
)

func TestAuthorizationUsesCurrentAccountAndSession(t *testing.T) {
	const secret = "local test signing key only"
	sessionID := strings.Repeat("x", 43)
	now := time.Now()
	claims := models.JWTClaims{
		UserID: 42, Role: models.RoleAdmin,
		RegisteredClaims: jwt.RegisteredClaims{ID: sessionID, Subject: "42", Issuer: models.SessionTokenIssuer,
			IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute))},
	}
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(secret))
	if err != nil {
		t.Fatal(err)
	}
	current := &models.User{ID: 42, Role: models.RoleStudent}
	handler := AuthMiddleware(secret, func(_ context.Context, userID int, id string) (*models.User, error) {
		if userID != 42 || id != sessionID {
			t.Fatalf("unexpected account or session passed to lookup")
		}
		return current, nil
	})(RequireRoles(models.RoleAdmin)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})))

	check := func(status int) {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, "/admin", nil)
		req.Header.Set("Authorization", "Bearer "+token)
		resp := httptest.NewRecorder()
		handler.ServeHTTP(resp, req)
		if resp.Code != status {
			t.Fatalf("got HTTP %d, want %d", resp.Code, status)
		}
	}
	check(http.StatusForbidden)
	current.Role = models.RoleAdmin
	check(http.StatusNoContent)
	current = nil
	check(http.StatusUnauthorized)
}
