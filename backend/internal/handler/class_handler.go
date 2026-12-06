package handler

import (
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type ClassHandler struct {
	classes    *repository.ClassRepository
	curriculum *repository.CurriculumRepository
	academic   *repository.AcademicRepository
}

func NewClassHandler(classes *repository.ClassRepository, curriculum *repository.CurriculumRepository, academic *repository.AcademicRepository) *ClassHandler {
	return &ClassHandler{classes: classes, curriculum: curriculum, academic: academic}
}

func (h *ClassHandler) RegisterRoutes(r chi.Router) {
	r.Get("/classes", h.list)
	r.Get("/classes/{id}", h.detail)
	r.Get("/classes/{id}/subjects", h.subjects)
	r.Group(func(admin chi.Router) {
		admin.Use(middleware.RequireRoles(models.RoleAdmin))
		admin.Post("/classes", h.save)
		admin.Put("/classes/{id}", h.save)
		admin.Put("/classes/{id}/teacher", h.assignTeacher)
		admin.Delete("/classes/{id}", h.archive)
		admin.Post("/classes/{id}/enroll", h.enroll)
		admin.Delete("/classes/{id}/students/{studentId}", h.endEnrollment)
		admin.Put("/classes/{id}/subjects", h.setSubjects)
		admin.Get("/classes/{id}/promotion-candidates", h.promotionCandidates)
	})
}

func (h *ClassHandler) promotionCandidates(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	rows, err := h.academic.PromotionCandidates(r.Context(), id)
	reply(w, r, http.StatusOK, rows, err)
}

func (h *ClassHandler) list(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.GetUserFromContext(r.Context())
	rows, err := h.classes.List(r.Context(), u.Role, u.UserID, r.URL.Query().Get("include_archived") == "true")
	reply(w, r, http.StatusOK, rows, err)
}

func (h *ClassHandler) detail(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	class, err := h.classes.Get(r.Context(), id, u.Role, u.UserID)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	detail := models.ClassDetail{Class: class, Students: []models.UserResponse{}}
	if u.Role != models.RoleStudent {
		detail.Students, err = h.classes.Students(r.Context(), id, u.Role, u.UserID)
	}
	reply(w, r, http.StatusOK, detail, err)
}

func (h *ClassHandler) save(w http.ResponseWriter, r *http.Request) {
	var req models.CreateClassRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid class details")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Section = strings.TrimSpace(req.Section)
	req.Room = strings.TrimSpace(req.Room)
	req.Schedule = strings.TrimSpace(req.Schedule)
	if req.Name == "" || req.Section == "" || utf8.RuneCountInString(req.Name) > 100 || utf8.RuneCountInString(req.Section) > 50 ||
		utf8.RuneCountInString(req.Room) > 50 || utf8.RuneCountInString(req.Schedule) > 100 {
		WriteError(w, http.StatusBadRequest, "enter a valid class name, section, room and schedule")
		return
	}
	status := http.StatusCreated
	var id int
	if r.Method == http.MethodPut {
		status = http.StatusOK
		var err error
		id, err = userRouteID(r)
		if err != nil {
			writeRepositoryError(w, r, err)
			return
		}
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	id, err := h.classes.Save(r.Context(), u.UserID, id, req)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	class, err := h.classes.Get(r.Context(), id, u.Role, u.UserID)
	reply(w, r, status, class, err)
}

func (h *ClassHandler) assignTeacher(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var req struct {
		TeacherID *int `json:"teacher_id"`
	}
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid faculty member")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	err = h.classes.AssignTeacher(r.Context(), u.UserID, id, req.TeacherID)
	reply(w, r, http.StatusNoContent, nil, err)
}

func (h *ClassHandler) archive(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	reply(w, r, http.StatusNoContent, nil, h.classes.Archive(r.Context(), u.UserID, id))
}

func (h *ClassHandler) enroll(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var req models.EnrollRequest
	if err := DecodeJSON(r, &req); err != nil || req.StudentID <= 0 {
		WriteError(w, http.StatusBadRequest, "invalid student ID")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	err = h.academic.MoveStudents(r.Context(), u.UserID, models.MoveStudentsRequest{ClassID: id, StudentIDs: []int{req.StudentID}})
	reply(w, r, http.StatusNoContent, nil, err)
}

func (h *ClassHandler) endEnrollment(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	student, err := strconv.Atoi(chi.URLParam(r, "studentId"))
	if err != nil || student <= 0 {
		WriteError(w, http.StatusBadRequest, "invalid student ID")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	reply(w, r, http.StatusNoContent, nil, h.classes.EndEnrollment(r.Context(), u.UserID, id, student))
}

func (h *ClassHandler) subjects(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	if _, err = h.classes.Get(r.Context(), id, u.Role, u.UserID); err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var student int
	if u.Role == models.RoleStudent {
		student = u.UserID
	}
	rows, err := h.curriculum.ListCourses(r.Context(), 0, id, student)
	reply(w, r, http.StatusOK, rows, err)
}

func (h *ClassHandler) setSubjects(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var req struct {
		IDs []int `json:"subject_ids"`
	}
	if err := DecodeJSON(r, &req); err != nil || req.IDs == nil || len(req.IDs) > 200 {
		WriteError(w, http.StatusBadRequest, "invalid subject selections")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	reply(w, r, http.StatusNoContent, nil, h.classes.SetSubjects(r.Context(), u.UserID, id, req.IDs))
}
