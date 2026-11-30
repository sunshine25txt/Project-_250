package handler

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/service"
)

type UserHandler struct {
	userService *service.UserService
}

func NewUserHandler(userService *service.UserService) *UserHandler {
	return &UserHandler{userService: userService}
}

func (h *UserHandler) ListUsers(w http.ResponseWriter, r *http.Request) {
	role := r.URL.Query().Get("role")
	users, err := h.userService.ListUsers(r.Context(), role)
	if err != nil {
		WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	WriteJSON(w, http.StatusOK, users)
}

func (h *UserHandler) GetUser(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		WriteError(w, http.StatusBadRequest, "invalid user id")
		return
	}

	user, err := h.userService.GetUserByID(r.Context(), id)
	if err != nil {
		WriteError(w, http.StatusNotFound, err.Error())
		return
	}

	WriteJSON(w, http.StatusOK, user)
}

func (h *UserHandler) CreateUser(w http.ResponseWriter, r *http.Request) {
	claims, _ := middleware.GetUserFromContext(r.Context())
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

	// Teachers can only create students
	if claims != nil && claims.Role == models.RoleTeacher {
		if req.Role != "" && req.Role != models.RoleStudent {
			WriteError(w, http.StatusForbidden, "faculty members can only add students")
			return
		}
		req.Role = models.RoleStudent
	}

	// Block admin role creation - only for protected internal use
	if req.Role == models.RoleAdmin {
		WriteError(w, http.StatusForbidden, "admin accounts cannot be created via this endpoint")
		return
	}

	// Check previous database for existing email
	existing, err := h.userService.GetUserByEmail(r.Context(), req.Email)
	if err != nil {
		WriteError(w, http.StatusInternalServerError, "failed to verify existing users")
		return
	}
	if existing != nil {
		WriteError(w, http.StatusConflict, fmt.Sprintf("A user with email '%s' already exists in the database", req.Email))
		return
	}

	user, err := h.userService.CreateUser(r.Context(), req)
	if err != nil {
		WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	WriteJSON(w, http.StatusCreated, user)
}

func (h *UserHandler) DeleteUser(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		WriteError(w, http.StatusBadRequest, "invalid user id")
		return
	}

	if err := h.userService.DeleteUser(r.Context(), id); err != nil {
		WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	WriteJSON(w, http.StatusOK, map[string]string{"message": "user deleted successfully"})
}
