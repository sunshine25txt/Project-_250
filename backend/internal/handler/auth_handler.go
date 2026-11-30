package handler

import (
	"fmt"
	"net/http"
	"strings"

	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/service"
)

type AuthHandler struct {
	authService *service.AuthService
	userService *service.UserService
}

func NewAuthHandler(authService *service.AuthService, userService *service.UserService) *AuthHandler {
	return &AuthHandler{
		authService: authService,
		userService: userService,
	}
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req models.LoginRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	res, err := h.authService.Login(r.Context(), req.Email, req.Password)
	if err != nil {
		WriteError(w, http.StatusUnauthorized, err.Error())
		return
	}

	WriteJSON(w, http.StatusOK, res)
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req models.CreateUserRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.Name = strings.TrimSpace(req.Name)
	req.Password = strings.TrimSpace(req.Password)
	req.Role = strings.TrimSpace(strings.ToLower(req.Role))
	req.Phone = strings.TrimSpace(req.Phone)

	if req.Name == "" {
		WriteError(w, http.StatusBadRequest, "Full name is required")
		return
	}
	if req.Email == "" {
		WriteError(w, http.StatusBadRequest, "Email address is required")
		return
	}
	if req.Password == "" {
		WriteError(w, http.StatusBadRequest, "Password is required")
		return
	}
	if len(req.Password) < 8 {
		WriteError(w, http.StatusBadRequest, "Password must be at least 8 characters long")
		return
	}

	// Default role to student if not provided
	if req.Role == "" {
		req.Role = models.RoleStudent
	}
	// Block public admin registration - only existing admins can create admin accounts
	if req.Role != models.RoleStudent && req.Role != models.RoleTeacher {
		WriteError(w, http.StatusBadRequest, "Role must be 'student' or 'teacher'")
		return
	}

	// Check if user already exists in previous database records
	existing, err := h.userService.GetUserByEmail(r.Context(), req.Email)
	if err != nil {
		WriteError(w, http.StatusInternalServerError, "failed to check existing database records")
		return
	}
	if existing != nil {
		WriteError(w, http.StatusConflict, fmt.Sprintf("A user with email '%s' already exists in the database. Please sign in or use another email.", req.Email))
		return
	}

	// Save new user in database
	user, err := h.userService.CreateUser(r.Context(), req)
	if err != nil {
		WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Generate login token immediately so user is automatically authenticated with their new account
	loginRes, err := h.authService.Login(r.Context(), req.Email, req.Password)
	if err != nil {
		WriteJSON(w, http.StatusCreated, models.LoginResponse{
			User: *user,
		})
		return
	}

	WriteJSON(w, http.StatusCreated, loginRes)
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetUserFromContext(r.Context())
	if !ok {
		WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	user, err := h.userService.GetUserByID(r.Context(), claims.UserID)
	if err != nil {
		WriteError(w, http.StatusNotFound, "user not found")
		return
	}

	WriteJSON(w, http.StatusOK, user)
}
