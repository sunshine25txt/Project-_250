package handler

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/repository"
)

type AccountHandler struct {
	users *repository.UserRepository
}

func NewAccountHandler(users *repository.UserRepository) *AccountHandler {
	return &AccountHandler{users: users}
}

func (h *AccountHandler) List(w http.ResponseWriter, r *http.Request) {
	values := r.URL.Query()
	query, status := strings.TrimSpace(values.Get("query")), values.Get("status")
	if len(query) > 150 {
		WriteError(w, http.StatusBadRequest, "search must be at most 150 characters")
		return
	}
	switch status {
	case "", "active", "inactive", "archived", "pending":
	default:
		WriteError(w, http.StatusBadRequest, "invalid account status")
		return
	}
	offset := 0
	if raw := values.Get("offset"); raw != "" {
		var err error
		if offset, err = strconv.Atoi(raw); err != nil || offset < 0 {
			WriteError(w, http.StatusBadRequest, "invalid record offset")
			return
		}
	}
	accounts, err := h.users.ListAccounts(r.Context(), query, status, offset)
	if err != nil {
		WriteError(w, http.StatusInternalServerError, "could not load accounts")
		return
	}
	more := len(accounts) > repository.AccountsPageSize
	if more {
		accounts = accounts[:repository.AccountsPageSize]
	}
	WriteJSON(w, http.StatusOK, map[string]any{"items": accounts, "has_more": more})
}

func (h *AccountHandler) Update(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetUserFromContext(r.Context())
	if !ok {
		WriteError(w, http.StatusUnauthorized, "sign in is required")
		return
	}
	id, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil || id <= 0 {
		WriteError(w, http.StatusBadRequest, "invalid account id")
		return
	}
	var change repository.AccountChange
	if err := DecodeJSON(r, &change); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid account changes")
		return
	}
	account, err := h.users.UpdateAccount(r.Context(), claims.UserID, id, change)
	switch {
	case err == nil:
		WriteJSON(w, http.StatusOK, account)
	case errors.Is(err, repository.ErrAccountPermission):
		WriteError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, repository.ErrAccountNotFound):
		WriteError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, repository.ErrAccountChange):
		WriteError(w, http.StatusConflict, err.Error())
	default:
		WriteError(w, http.StatusInternalServerError, "could not update the account")
	}
}
