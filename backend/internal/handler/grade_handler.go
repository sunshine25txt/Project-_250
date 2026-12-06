package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

type GradeHandler struct {
	repo    *repository.GradeRepository
	service *service.GradeService
}

func NewGradeHandler(repo *repository.GradeRepository, gradeService *service.GradeService) *GradeHandler {
	return &GradeHandler{repo: repo, service: gradeService}
}

func (h *GradeHandler) RegisterRoutes(router chi.Router) {
	reader := middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)
	staff := middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)
	admin := middleware.RequireRoles(models.RoleAdmin)
	router.With(reader).Get("/grades", h.listGrades)
	router.With(staff).Post("/grades", h.recordGrade)
	router.With(reader).Get("/exams", h.listExams)
	router.With(admin).Post("/exams", h.createExam)
	router.With(reader).Get("/exams/{id}", h.getExam)
	router.With(staff).Put("/exams/{id}/marks", h.saveMarks)
	router.With(staff).Post("/exams/{id}/workflow", h.changeWorkflow)
}

func readExamFilter(r *http.Request) (models.ExamFilter, bool) {
	var filter models.ExamFilter
	params := r.URL.Query()
	for _, pair := range []struct {
		key  string
		dest *int
	}{
		{"class_id", &filter.ClassID}, {"student_id", &filter.StudentID}, {"academic_year_id", &filter.AcademicYearID},
		{"academic_period_id", &filter.AcademicPeriodID}, {"exam_id", &filter.ExamID},
	} {
		if raw := params.Get(pair.key); raw != "" {
			value, err := strconv.Atoi(raw)
			if err != nil || value <= 0 {
				return filter, false
			}
			*pair.dest = value
		}
	}
	if raw := params.Get("legacy_only"); raw != "" {
		if raw != "true" && raw != "false" {
			return filter, false
		}
		filter.LegacyOnly = raw == "true"
	}
	return filter, true
}

func (h *GradeHandler) listGrades(w http.ResponseWriter, r *http.Request) {
	filter, valid := readExamFilter(r)
	if !valid {
		WriteError(w, http.StatusBadRequest, "invalid grade filters")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	if actor.Role != models.RoleStudent && filter.ClassID == 0 && filter.StudentID == 0 && filter.ExamID == 0 &&
		filter.AcademicYearID == 0 && filter.AcademicPeriodID == 0 {
		WriteError(w, http.StatusBadRequest, "choose a class, student, academic year, semester, or examination")
		return
	}

	results, err := h.repo.ListResults(r.Context(), actor, filter)
	if err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, results)
}

func (h *GradeHandler) listExams(w http.ResponseWriter, r *http.Request) {
	filter, valid := readExamFilter(r)
	if !valid {
		WriteError(w, http.StatusBadRequest, "invalid examination filters")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	exams, err := h.repo.ListExams(r.Context(), actor, filter)
	if err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, exams)
}

func (h *GradeHandler) getExam(w http.ResponseWriter, r *http.Request) {
	id, ok := readResourceID(w, r, "examination")
	if !ok {
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	details, err := h.repo.GetExam(r.Context(), actor, id)
	if err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, details)
}

func (h *GradeHandler) createExam(w http.ResponseWriter, r *http.Request) {
	var req models.CreateExamRequest
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid examination details")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	exam, err := h.service.CreateExam(r.Context(), actor.UserID, req)
	if err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusCreated, exam)
}

func (h *GradeHandler) saveMarks(w http.ResponseWriter, r *http.Request) {
	examID, ok := readResourceID(w, r, "examination")
	if !ok {
		return
	}
	var req struct {
		Marks []models.ExamMark `json:"marks"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid marks")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	if err := h.service.SaveMarks(r.Context(), actor, examID, req.Marks); err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusNoContent, nil)
}

func (h *GradeHandler) recordGrade(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ExamID int `json:"exam_id"`
		models.ExamMark
	}
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	if err := DecodeJSON(r, &req); err != nil || req.ExamID <= 0 || req.Score == nil {
		WriteError(w, http.StatusBadRequest, "examination ID, subject ID, student ID, and score are required")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	if err := h.service.SaveMarks(r.Context(), actor, req.ExamID, []models.ExamMark{req.ExamMark}); err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusCreated, req)
}

func (h *GradeHandler) changeWorkflow(w http.ResponseWriter, r *http.Request) {
	examID, ok := readResourceID(w, r, "examination")
	if !ok {
		return
	}
	var req struct {
		Action string `json:"action"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 4<<10)
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid examination action")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	switch req.Action {
	case "submit":
	case "approve", "publish", "return":
		if actor.Role != models.RoleAdmin {
			WriteError(w, http.StatusForbidden, "only administrators can review or publish an examination")
			return
		}
	default:
		WriteError(w, http.StatusBadRequest, "unknown examination action")
		return
	}
	exam, err := h.repo.ChangeWorkflow(r.Context(), actor, examID, req.Action)
	if err != nil {
		writeExamError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, exam)
}

func readResourceID(w http.ResponseWriter, r *http.Request, resource string) (int, bool) {
	id, err := strconv.Atoi(chi.URLParam(r, "id"))
	if err != nil || id <= 0 {
		WriteError(w, http.StatusBadRequest, "invalid "+resource+" ID")
		return 0, false
	}
	return id, true
}

func writeExamError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, repository.ErrExamInput):
		WriteError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, repository.ErrExamNotFound):
		WriteError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, repository.ErrExamConflict):
		WriteError(w, http.StatusConflict, err.Error())
	default:
		writeRepositoryError(w, r, err)
	}
}
