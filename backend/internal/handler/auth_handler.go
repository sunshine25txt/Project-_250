package handler

import (
	"errors"
	"mime"
	"net/http"
	"strings"
	"time"

	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

const refreshCookie = "school_refresh"
const refreshCookiePath = "/api/auth"

type AuthHandler struct {
	authService *service.AuthService
	userService *service.UserService
}

func NewAuthHandler(authService *service.AuthService, userService *service.UserService) *AuthHandler {
	return &AuthHandler{authService: authService, userService: userService}
}

func requireAuthJSON(w http.ResponseWriter, r *http.Request) bool {
	mt, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mt != "application/json" {
		WriteError(w, http.StatusUnsupportedMediaType, "request must use application/json")
		return false
	}
	return true
}

func requireSessionRequest(w http.ResponseWriter, r *http.Request) bool {
	if r.Header.Get("X-Session-Request") != "1" {
		WriteError(w, http.StatusForbidden, "invalid session request")
		return false
	}
	return true
}

func (h *AuthHandler) sessionCookie(w http.ResponseWriter, token string, expires time.Time, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name: refreshCookie, Value: token, Path: refreshCookiePath, Expires: expires, MaxAge: maxAge,
		HttpOnly: true, Secure: h.authService.SecureCookies(), SameSite: http.SameSiteStrictMode,
	})
}

func (h *AuthHandler) writeResult(w http.ResponseWriter, status int, result *service.AuthResult) {
	w.Header().Set("Cache-Control", "no-store")
	if result.RefreshToken != "" {
		h.sessionCookie(w, result.RefreshToken, result.RefreshExpiry, 0)
	}
	WriteJSON(w, status, result)
}

func writeAuthenticationError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, service.ErrInvalidCredentials), errors.Is(err, service.ErrInvalidGoogle),
		errors.Is(err, repository.ErrAuthSession):
		WriteError(w, http.StatusUnauthorized, err.Error())
	case errors.Is(err, service.ErrTeacherPending), errors.Is(err, service.ErrStudentPending):
		WriteError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, service.ErrSignInThrottled):
		WriteError(w, http.StatusTooManyRequests, err.Error())
	case errors.Is(err, service.ErrInvalidSignup), errors.Is(err, service.ErrInvalidPassword),
		errors.Is(err, repository.ErrResetCode):
		WriteError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, repository.ErrAccountExists):
		WriteError(w, http.StatusConflict, err.Error())
	case errors.Is(err, service.ErrEmailUnavailable):
		WriteError(w, http.StatusServiceUnavailable, err.Error())
	default:
		WriteError(w, http.StatusInternalServerError, "could not complete the authentication request")
	}
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	if !requireAuthJSON(w, r) {
		return
	}
	var req models.LoginRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid sign-in details")
		return
	}
	res, err := h.authService.Login(r.Context(), req.Email, req.Password)
	if err != nil {
		writeAuthenticationError(w, err)
		return
	}
	h.writeResult(w, http.StatusOK, res)
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	if !requireAuthJSON(w, r) {
		return
	}
	var req models.CreateUserRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid registration details")
		return
	}
	res, err := h.authService.Register(r.Context(), req)
	if err != nil {
		writeAuthenticationError(w, err)
		return
	}
	h.writeResult(w, http.StatusCreated, res)
}

func (h *AuthHandler) Refresh(w http.ResponseWriter, r *http.Request) {
	if !requireSessionRequest(w, r) {
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	cookie, err := r.Cookie(refreshCookie)
	if err != nil || cookie.Value == "" {
		writeAuthenticationError(w, repository.ErrAuthSession)
		return
	}
	res, err := h.authService.Refresh(r.Context(), cookie.Value)
	if err != nil {
		if errors.Is(err, repository.ErrAuthSession) {
			h.sessionCookie(w, "", time.Unix(1, 0), -1)
		}
		writeAuthenticationError(w, err)
		return
	}
	h.writeResult(w, http.StatusOK, res)
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	if !requireSessionRequest(w, r) {
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	if cookie, err := r.Cookie(refreshCookie); err == nil && cookie.Value != "" {
		if err := h.authService.Logout(r.Context(), cookie.Value); err != nil {
			writeAuthenticationError(w, err)
			return
		}
	}
	h.sessionCookie(w, "", time.Unix(1, 0), -1)
	w.WriteHeader(http.StatusNoContent)
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetUserFromContext(r.Context())
	if !ok {
		WriteError(w, http.StatusUnauthorized, "sign in is required")
		return
	}
	user, err := h.userService.GetUserByID(r.Context(), claims.UserID)
	if err != nil {
		WriteError(w, http.StatusNotFound, "account not found")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	WriteJSON(w, http.StatusOK, user)
}

func (h *AuthHandler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetUserFromContext(r.Context())
	if !ok {
		WriteError(w, http.StatusUnauthorized, "sign in is required")
		return
	}
	var req models.UpdateProfileRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid profile details")
		return
	}
	user, err := h.userService.UpdateProfile(r.Context(), claims.UserID, req.Name, req.AvatarURL)
	if err != nil {
		WriteError(w, http.StatusBadRequest, "could not update your profile")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	WriteJSON(w, http.StatusOK, user)
}

func (h *AuthHandler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	if !requireAuthJSON(w, r) {
		return
	}
	var req models.ForgotPasswordRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid email details")
		return
	}
	if err := h.authService.ForgotPassword(r.Context(), req.Email); err != nil {
		writeAuthenticationError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]string{
		"message": "If the account is eligible for password reset, check its inbox for a code.",
	})
}

func (h *AuthHandler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	if !requireAuthJSON(w, r) {
		return
	}
	var req models.ResetPasswordRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid password reset details")
		return
	}
	if err := h.authService.ResetPassword(r.Context(), req.Email, strings.TrimSpace(req.OTP), req.NewPassword); err != nil {
		writeAuthenticationError(w, err)
		return
	}
	h.sessionCookie(w, "", time.Unix(1, 0), -1)
	WriteJSON(w, http.StatusOK, map[string]string{"message": "Password reset successfully. Sign in with your new password."})
}

func (h *AuthHandler) GoogleLogin(w http.ResponseWriter, r *http.Request) {
	if !requireAuthJSON(w, r) {
		return
	}
	var req models.GoogleAuthRequest
	if err := DecodeJSON(r, &req); err != nil || strings.TrimSpace(req.IDToken) == "" {
		WriteError(w, http.StatusBadRequest, "Google credential is required")
		return
	}
	res, err := h.authService.GoogleLogin(r.Context(), req)
	if err != nil {
		writeAuthenticationError(w, err)
		return
	}
	h.writeResult(w, http.StatusOK, res)
}
