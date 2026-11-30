package handler

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/service"
)

type GradeHandler struct {
	gradeService *service.GradeService
}

func NewGradeHandler(gradeService *service.GradeService) *GradeHandler {
	return &GradeHandler{gradeService: gradeService}
}

func (h *GradeHandler) RecordGrade(w http.ResponseWriter, r *http.Request) {
	var req models.CreateGradeRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	grade, err := h.gradeService.RecordGrade(r.Context(), req)
	if err != nil {
		WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	WriteJSON(w, http.StatusCreated, grade)
}

func (h *GradeHandler) ListGrades(w http.ResponseWriter, r *http.Request) {
	claims, _ := middleware.GetUserFromContext(r.Context())

	classIDStr := r.URL.Query().Get("class_id")
	studentIDStr := r.URL.Query().Get("student_id")

	// If student, restrict to their own grades
	if claims != nil && claims.Role == models.RoleStudent {
		grades, err := h.gradeService.GetStudentGrades(r.Context(), claims.UserID)
		if err != nil {
			WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		WriteJSON(w, http.StatusOK, grades)
		return
	}

	if classIDStr != "" {
		classID, err := strconv.Atoi(classIDStr)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "invalid class_id")
			return
		}
		grades, err := h.gradeService.GetClassGrades(r.Context(), classID)
		if err != nil {
			WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		WriteJSON(w, http.StatusOK, grades)
		return
	}

	if studentIDStr != "" {
		studentID, err := strconv.Atoi(studentIDStr)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "invalid student_id")
			return
		}
		grades, err := h.gradeService.GetStudentGrades(r.Context(), studentID)
		if err != nil {
			WriteError(w, http.StatusInternalServerError, err.Error())
			return
		}
		WriteJSON(w, http.StatusOK, grades)
		return
	}

	WriteError(w, http.StatusBadRequest, "either class_id or student_id query parameter is required")
}

func (h *GradeHandler) DeleteGrade(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		WriteError(w, http.StatusBadRequest, "invalid grade id")
		return
	}

	if err := h.gradeService.DeleteGrade(r.Context(), id); err != nil {
		WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}

	WriteJSON(w, http.StatusOK, map[string]string{"message": "grade deleted successfully"})
}
