package handler

import (
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

type CurriculumHandler struct {
	curriculum *repository.CurriculumRepository
	academic   *repository.AcademicRepository
	users      *service.UserService
}

func NewCurriculumHandler(curriculum *repository.CurriculumRepository, academic *repository.AcademicRepository, users *service.UserService) *CurriculumHandler {
	return &CurriculumHandler{curriculum: curriculum, academic: academic, users: users}
}

func (h *CurriculumHandler) RegisterRoutes(r chi.Router) {
	r.Get("/semesters", h.levels)
	r.Get("/semesters/active", h.active)
	r.Get("/courses", h.courses)
	r.With(middleware.RequireRoles(models.RoleStudent)).Get("/my/semester", h.studentLevel)
	r.Get("/academic/years", h.years)
	r.Get("/academic/periods", h.periods)
	r.Group(func(admin chi.Router) {
		admin.Use(middleware.RequireRoles(models.RoleAdmin))
		admin.Post("/academic/years", h.createYear)
		admin.Post("/academic/periods", h.createPeriod)
		admin.Post("/academic/periods/{id}/transition", h.transition)
		admin.Post("/academic/enrollments", h.promote)
		admin.Get("/students/{id}/enrollments", h.enrollmentHistory)
		admin.Put("/students/{id}/semester", h.assignClass)
		admin.Post("/courses", h.saveCourse)
		admin.Put("/courses/{id}", h.saveCourse)
		admin.Delete("/courses/{id}", h.archiveCourse)
	})
}

func (h *CurriculumHandler) enrollmentHistory(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	rows, err := h.academic.EnrollmentHistory(r.Context(), id)
	reply(w, r, http.StatusOK, rows, err)
}

func (h *CurriculumHandler) levels(w http.ResponseWriter, r *http.Request) {
	rows, err := h.curriculum.ListSemesters(r.Context())
	reply(w, r, http.StatusOK, rows, err)
}

func (h *CurriculumHandler) years(w http.ResponseWriter, r *http.Request) {
	rows, err := h.academic.Years(r.Context())
	reply(w, r, http.StatusOK, rows, err)
}

func (h *CurriculumHandler) periods(w http.ResponseWriter, r *http.Request) {
	rows, err := h.academic.Periods(r.Context())
	reply(w, r, http.StatusOK, rows, err)
}

func (h *CurriculumHandler) active(w http.ResponseWriter, r *http.Request) {
	rows, err := h.academic.Periods(r.Context())
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var active *models.AcademicPeriod
	for i := range rows {
		if rows[i].Status == "active" {
			active = &rows[i]
			break
		}
	}
	WriteJSON(w, http.StatusOK, active)
}

func (h *CurriculumHandler) studentLevel(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.GetUserFromContext(r.Context())
	level, err := h.curriculum.StudentSemester(r.Context(), u.UserID)
	reply(w, r, http.StatusOK, level, err)
}

func (h *CurriculumHandler) courses(w http.ResponseWriter, r *http.Request) {
	var level int
	if raw := r.URL.Query().Get("semester_id"); raw != "" {
		var err error
		level, err = strconv.Atoi(raw)
		if err != nil || level <= 0 {
			WriteError(w, http.StatusBadRequest, "invalid curriculum level")
			return
		}
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	var student int
	if u.Role == models.RoleStudent {
		student = u.UserID
	}
	rows, err := h.curriculum.ListCourses(r.Context(), level, 0, student)
	reply(w, r, http.StatusOK, rows, err)
}

func periodRange(name, start, end string) bool {
	s, err1 := time.Parse(time.DateOnly, start)
	e, err2 := time.Parse(time.DateOnly, end)
	return name != "" && utf8.RuneCountInString(name) <= 80 && err1 == nil && err2 == nil && s.Year() >= 1900 && !e.Before(s)
}

func (h *CurriculumHandler) createYear(w http.ResponseWriter, r *http.Request) {
	var year models.AcademicYear
	if err := DecodeJSON(r, &year); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid academic year")
		return
	}
	year.Name = strings.TrimSpace(year.Name)
	if !periodRange(year.Name, year.StartsOn, year.EndsOn) {
		WriteError(w, http.StatusBadRequest, "enter an academic year name and ordered start and end dates")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	year, err := h.academic.CreateYear(r.Context(), u.UserID, year)
	reply(w, r, http.StatusCreated, year, err)
}

func (h *CurriculumHandler) createPeriod(w http.ResponseWriter, r *http.Request) {
	var period models.AcademicPeriod
	if err := DecodeJSON(r, &period); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid semester")
		return
	}
	period.Name = strings.TrimSpace(period.Name)
	if period.AcademicYearID <= 0 || period.TermNo < 1 || period.TermNo > 4 || !periodRange(period.Name, period.StartsOn, period.EndsOn) {
		WriteError(w, http.StatusBadRequest, "choose a year and enter a semester name, number and valid dates")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	period, err := h.academic.CreatePeriod(r.Context(), u.UserID, period)
	reply(w, r, http.StatusCreated, period, err)
}

func (h *CurriculumHandler) transition(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var req struct {
		Status string `json:"status"`
	}
	if err := DecodeJSON(r, &req); err != nil || (req.Status != "active" && req.Status != "closed") {
		WriteError(w, http.StatusBadRequest, "choose activation or closure")
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	reply(w, r, http.StatusNoContent, nil, h.academic.Transition(r.Context(), u.UserID, id, req.Status))
}

func (h *CurriculumHandler) promote(w http.ResponseWriter, r *http.Request) {
	var req models.MoveStudentsRequest
	if err := DecodeJSON(r, &req); err != nil || req.ClassID <= 0 || len(req.StudentIDs) == 0 || len(req.StudentIDs) > 500 {
		WriteError(w, http.StatusBadRequest, "choose a destination class and up to 500 students")
		return
	}
	if req.EffectiveOn != "" {
		if _, err := time.Parse(time.DateOnly, req.EffectiveOn); err != nil {
			WriteError(w, http.StatusBadRequest, "invalid effective date")
			return
		}
	}
	seen := make(map[int]bool, len(req.StudentIDs))
	for _, id := range req.StudentIDs {
		if id <= 0 || seen[id] {
			WriteError(w, http.StatusBadRequest, "each selected student must appear once")
			return
		}
		seen[id] = true
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	reply(w, r, http.StatusNoContent, nil, h.academic.MoveStudents(r.Context(), u.UserID, req))
}

func (h *CurriculumHandler) assignClass(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	var req struct {
		ClassID int    `json:"class_id"`
		LevelID int    `json:"semester_id"`
		Section string `json:"section"`
		models.EnrollmentDetails
	}
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid enrollment details")
		return
	}
	if req.ClassID == 0 {
		req.ClassID, err = h.curriculum.ResolveClass(r.Context(), req.LevelID, req.Section)
		if err != nil {
			writeRepositoryError(w, r, err)
			return
		}
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	account, err := h.users.UpdateUser(r.Context(), u.UserID, id, models.UpdateUserRequest{ClassID: &req.ClassID, EnrollmentDetails: req.EnrollmentDetails})
	reply(w, r, http.StatusOK, account, err)
}

func (h *CurriculumHandler) saveCourse(w http.ResponseWriter, r *http.Request) {
	var req models.SaveCurriculumCourseRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid subject details")
		return
	}
	req.Title = strings.TrimSpace(req.Title)
	req.Code = strings.TrimSpace(req.Code)
	req.AcademicGroup = strings.TrimSpace(req.AcademicGroup)
	if req.AcademicGroup == "" {
		req.AcademicGroup = "General"
	}
	if req.SemesterID <= 0 || req.Title == "" || req.Code == "" ||
		utf8.RuneCountInString(req.Title) > 180 || utf8.RuneCountInString(req.Code) > 24 || utf8.RuneCountInString(req.AcademicGroup) > 40 ||
		req.TheoryHours < 0 || req.LabHours < 0 || req.Credits < 0 || req.Credits > 999.9 || math.IsNaN(req.Credits) {
		WriteError(w, http.StatusBadRequest, "enter a subject code, title, curriculum level and valid hours")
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
	c, err := h.curriculum.SaveCourse(r.Context(), u.UserID, id, req)
	reply(w, r, status, c, err)
}

func (h *CurriculumHandler) archiveCourse(w http.ResponseWriter, r *http.Request) {
	id, err := userRouteID(r)
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	u, _ := middleware.GetUserFromContext(r.Context())
	reply(w, r, http.StatusNoContent, nil, h.curriculum.DeleteCourse(r.Context(), u.UserID, id))
}
