package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"
	"school-management-backend/internal/repository"
)

type ErrorResponse struct {
	Error string `json:"error"`
}

func WriteJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if status != http.StatusNoContent {
		if err := json.NewEncoder(w).Encode(data); err != nil {
			slog.Error("write JSON response")
		}
	}
}

func WriteError(w http.ResponseWriter, status int, message string) {
	WriteJSON(w, status, ErrorResponse{Error: message})
}

func DecodeJSON(r *http.Request, v any) error {
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(v); err != nil {
		return err
	}
	if err := decoder.Decode(new(any)); !errors.Is(err, io.EOF) {
		return errors.New("request body must contain one JSON value")
	}
	return nil
}

func reply(w http.ResponseWriter, r *http.Request, status int, data any, err error) {
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	WriteJSON(w, status, data)
}

func writeRepositoryError(w http.ResponseWriter, r *http.Request, err error) {
	var validation repository.ValidationError
	var sql *pgconn.PgError
	switch {
	case errors.As(err, &validation):
		WriteError(w, http.StatusBadRequest, validation.Error())
	case errors.Is(err, repository.ErrNotFound):
		WriteError(w, http.StatusNotFound, "record not found")
	case errors.Is(err, repository.ErrForbidden):
		WriteError(w, http.StatusForbidden, "access denied")
	case errors.Is(err, repository.ErrConflict):
		WriteError(w, http.StatusConflict, "record already exists or has changed")
	case errors.As(err, &sql):
		switch sql.Code {
		case "23505", "23P01":
			WriteError(w, http.StatusConflict, "a matching or overlapping record already exists")
		case "22001", "22007", "22008", "22003", "23503", "23514":
			WriteError(w, http.StatusBadRequest, "one or more record values are invalid")
		default:
			slog.ErrorContext(r.Context(), "database request failed", "code", sql.Code)
			WriteError(w, http.StatusInternalServerError, "unable to complete this operation")
		}
	default:
		slog.ErrorContext(r.Context(), "request failed", "type", fmt.Sprintf("%T", err))
		WriteError(w, http.StatusInternalServerError, "unable to complete this operation")
	}
}
