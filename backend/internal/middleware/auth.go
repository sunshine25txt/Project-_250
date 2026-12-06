package middleware

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"school-management-backend/internal/models"
)

type contextKey string

const UserContextKey contextKey = "user_claims"

type SessionLookup func(context.Context, int, string) (*models.User, error)

func AuthMiddleware(secret string, lookup SessionLookup) func(http.Handler) http.Handler {
	parser := jwt.NewParser(jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithIssuer(models.SessionTokenIssuer), jwt.WithExpirationRequired(), jwt.WithIssuedAt())
	key := []byte(secret)
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			parts := strings.Fields(r.Header.Get("Authorization"))
			if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || len(parts[1]) > 4096 {
				writeAuthError(w, http.StatusUnauthorized, "sign in is required")
				return
			}
			claims := &models.JWTClaims{}
			_, err := parser.ParseWithClaims(parts[1], claims, func(*jwt.Token) (any, error) { return key, nil })
			if err != nil || claims.UserID < 1 || len(claims.ID) != 43 || claims.Subject != strconv.Itoa(claims.UserID) {
				writeAuthError(w, http.StatusUnauthorized, "invalid or expired session")
				return
			}
			user, err := lookup(r.Context(), claims.UserID, claims.ID)
			if err != nil {
				writeAuthError(w, http.StatusServiceUnavailable, "could not check your session")
				return
			}
			if user == nil {
				writeAuthError(w, http.StatusUnauthorized, "invalid or expired session")
				return
			}
			claims.Role, claims.Email, claims.Name = user.Role, user.Email, user.Name
			ctx := context.WithValue(r.Context(), UserContextKey, claims)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func RequireRoles(roles ...string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			claims, ok := GetUserFromContext(r.Context())
			if !ok {
				writeAuthError(w, http.StatusUnauthorized, "sign in is required")
				return
			}
			for _, role := range roles {
				if claims.Role == role {
					next.ServeHTTP(w, r)
					return
				}
			}
			writeAuthError(w, http.StatusForbidden, "you do not have permission to perform this action")
		})
	}
}

func GetUserFromContext(ctx context.Context) (*models.JWTClaims, bool) {
	claims, ok := ctx.Value(UserContextKey).(*models.JWTClaims)
	return claims, ok && claims != nil
}

func writeAuthError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}
