package handler

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

type UserHandler struct{ userService *service.UserService }

func NewUserHandler(userService *service.UserService) *UserHandler {
	return &UserHandler{userService: userService}
}

func (h *UserHandler) ListUsers(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.GetUserFromContext(r.Context())
	var teacherID int
	role := r.URL.Query().Get("role")
	if user.Role == models.RoleTeacher {
		teacherID = user.UserID
		role = models.RoleStudent
	}
	if role != "" && role != models.RoleAdmin && role != models.RoleTeacher && role != models.RoleStudent {
		writeRepositoryError(w, r, repository.ValidationError("invalid directory role"))
		return
	}
	includeArchived := user.Role == models.RoleAdmin && r.URL.Query().Get("include_archived") == "true"
	rows, err := h.userService.ListUsers(r.Context(), role, teacherID, includeArchived)
	reply(w, r, http.StatusOK, rows, err)
}

func (h *UserHandler) GetUser(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	user, _ := middleware.GetUserFromContext(r.Context())
	if user.Role != models.RoleAdmin && user.UserID != id {
		writeRepositoryError(w, r, repository.ErrForbidden)
		return
	}
	account, err := h.userService.GetUserByID(r.Context(), id)
	reply(w, r, http.StatusOK, account, err)
}

func (h *UserHandler) CreateUser(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.GetUserFromContext(r.Context())
	var req models.CreateUserRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid account details")
		return
	}
	account, err := h.userService.CreateUser(r.Context(), user.UserID, req)
	reply(w, r, http.StatusCreated, account, err)
}

func (h *UserHandler) UpdateUser(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	user, _ := middleware.GetUserFromContext(r.Context())
	var req models.UpdateUserRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid account details")
		return
	}
	account, err := h.userService.UpdateUser(r.Context(), user.UserID, id, req)
	reply(w, r, http.StatusOK, account, err)
}

func (h *UserHandler) DeleteUser(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	user, _ := middleware.GetUserFromContext(r.Context())
	err = h.userService.DeleteUser(r.Context(), user.UserID, id)
	reply(w, r, http.StatusOK, map[string]string{"message": "account archived"}, err)
}

func userRouteID(r *http.Request) (int, error) {
	id, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil || id <= 0 {
		return 0, repository.ValidationError("invalid record ID")
	}
	return id, nil
}
