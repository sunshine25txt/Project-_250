package handler

import (
	"errors"
	"math"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

type operationsHandler struct {
	repo     *repository.OperationsRepository
	location *time.Location
}

func RegisterOperationsRoutes(r chi.Router, db *pgxpool.Pool) {
	zone := os.Getenv("SCHOOL_TIME_ZONE")
	if zone == "" {
		zone = "Asia/Dhaka"
	}
	location, err := time.LoadLocation(zone)
	if err != nil {
		location = time.FixedZone("Asia/Dhaka", 6*60*60)
	}
	h := &operationsHandler{repo: repository.NewOperationsRepository(db), location: location}
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Get("/stats", h.stats)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Get("/search", h.search)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Get("/timetable", h.timetable)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Get("/timetable/subjects", h.timetableSubjects)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Post("/timetable", h.saveTimetable)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Put("/timetable/{id}", h.saveTimetable)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Delete("/timetable/{id}", h.archiveTimetable)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Get("/admissions", h.listAdmissions)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Post("/admissions", h.createAdmission)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Put("/admissions/{id}/review", h.reviewAdmission)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Get("/teacher-attendance", h.teacherAttendance)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Put("/teacher-attendance", h.saveTeacherAttendance)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Get("/attendance-report", h.reports(false))
	r.With(middleware.RequireRoles(models.RoleAdmin)).Get("/school-report", h.reports(true))
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Get("/leave-requests", h.leaveRequests)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Post("/leave-requests", h.requestLeave)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Put("/leave-requests/{id}/review", h.reviewLeave)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Get("/attendance-corrections", h.corrections)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Get("/attendance-corrections/records", h.correctionRecords)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Post("/attendance-corrections", h.requestCorrection)
	r.With(middleware.RequireRoles(models.RoleAdmin)).Put("/attendance-corrections/{id}/review", h.reviewCorrection)

	announcements := NewAnnouncementHandler(service.NewAnnouncementService(repository.NewAnnouncementRepository(db)))
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Get("/announcements/classes", announcements.Classes)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Get("/announcements", announcements.ListAnnouncements)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Get("/announcements/unread", announcements.Unread)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Put("/announcements/read", announcements.MarkRead)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher, models.RoleStudent)).Put("/announcements/{id}/read", announcements.MarkRead)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Post("/announcements", announcements.SaveAnnouncement)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Put("/announcements/{id}", announcements.SaveAnnouncement)
	r.With(middleware.RequireRoles(models.RoleAdmin, models.RoleTeacher)).Delete("/announcements/{id}", announcements.ArchiveAnnouncement)
}

func operator(r *http.Request) *models.JWTClaims {
	actor, _ := middleware.GetUserFromContext(r.Context())
	return actor
}

func optionalID(w http.ResponseWriter, raw, name string) (int, bool) {
	if raw == "" {
		return 0, true
	}
	id, err := strconv.Atoi(raw)
	if err != nil || !validOperationID(id) {
		WriteError(w, http.StatusBadRequest, name+" must be a positive ID")
		return 0, false
	}
	return id, true
}

func validOperationID(id int) bool {
	return id > 0 && id <= math.MaxInt32
}

func operationInput(w http.ResponseWriter, r *http.Request, value any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 128<<10)
	if err := DecodeJSON(r, value); err != nil {
		WriteError(w, http.StatusBadRequest, "Invalid request body")
		return false
	}
	return true
}

func operationResult(w http.ResponseWriter, r *http.Request, status int, data any, err error) {
	switch {
	case errors.Is(err, repository.ErrOperationNotFound):
		WriteError(w, http.StatusNotFound, "Record not found or unavailable")
	case errors.Is(err, repository.ErrOperationConflict), errors.Is(err, repository.ErrTimetableConflict):
		WriteError(w, http.StatusConflict, err.Error())
	case errors.Is(err, repository.ErrInvalidAssignment):
		WriteError(w, http.StatusUnprocessableEntity, err.Error())
	default:
		reply(w, r, status, data, err)
	}
}

func (h *operationsHandler) schoolDate() time.Time {
	year, month, day := time.Now().In(h.location).Date()
	return time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
}

func operationDate(w http.ResponseWriter, value string, fallback time.Time) (time.Time, bool) {
	if value == "" && !fallback.IsZero() {
		return fallback, true
	}
	date, err := time.Parse(time.DateOnly, value)
	if err != nil || date.Year() < 1900 || date.Year() > 2200 {
		WriteError(w, http.StatusBadRequest, "Enter a date in YYYY-MM-DD format (1900–2200)")
		return time.Time{}, false
	}
	return date, true
}

func (h *operationsHandler) search(w http.ResponseWriter, r *http.Request) {
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if size := utf8.RuneCountInString(query); size < 2 || size > 100 {
		WriteError(w, http.StatusBadRequest, "Enter 2 to 100 characters to search")
		return
	}
	results, err := h.repo.Search(r.Context(), operator(r), query, h.schoolDate().Format(time.DateOnly))
	operationResult(w, r, http.StatusOK, results, err)
}

func (h *operationsHandler) timetable(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	class, ok := optionalID(w, query.Get("class_id"), "class_id")
	if !ok {
		return
	}
	period, ok := optionalID(w, query.Get("academic_period_id"), "academic_period_id")
	if !ok {
		return
	}
	teacher, ok := optionalID(w, query.Get("teacher_id"), "teacher_id")
	if !ok {
		return
	}
	weekday := -1
	if v := query.Get("weekday"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 0 || n > 6 {
			WriteError(w, http.StatusBadRequest, "Choose a day of the week")
			return
		}
		weekday = n
	}
	room := strings.Join(strings.Fields(query.Get("room")), " ")
	if utf8.RuneCountInString(room) > 50 {
		WriteError(w, http.StatusBadRequest, "Room must be 50 characters or fewer")
		return
	}
	date := h.schoolDate().Format(time.DateOnly)
	rows, err := h.repo.Timetable(r.Context(), operator(r), class, period, weekday, teacher, room, date)
	operationResult(w, r, http.StatusOK, rows, err)
}

func (h *operationsHandler) timetableSubjects(w http.ResponseWriter, r *http.Request) {
	class, ok := optionalID(w, r.URL.Query().Get("class_id"), "class_id")
	if !ok {
		return
	}
	rows, err := h.repo.TimetableSubjects(r.Context(), class)
	operationResult(w, r, http.StatusOK, rows, err)
}

func (h *operationsHandler) saveTimetable(w http.ResponseWriter, r *http.Request) {
	id, ok := optionalID(w, chi.URLParam(r, "id"), "Timetable entry")
	if !ok {
		return
	}
	var entry models.TimetableEntry
	if !operationInput(w, r, &entry) {
		return
	}
	entry.Room = strings.Join(strings.Fields(entry.Room), " ")
	if !validOperationID(entry.ClassID) || !validOperationID(entry.TeacherID) || !validOperationID(entry.SubjectID) || entry.Room == "" ||
		utf8.RuneCountInString(entry.Room) > 50 || entry.Weekday < 0 || entry.Weekday > 6 ||
		entry.StartMinute < 0 || entry.StartMinute >= entry.EndMinute || entry.EndMinute > 1440 {
		WriteError(w, http.StatusBadRequest, "Choose the class, subject, teacher, room, weekday and a valid time slot")
		return
	}
	status := http.StatusCreated
	if id > 0 {
		status = http.StatusOK
	}
	entryID, err := h.repo.SaveTimetable(r.Context(), operator(r).UserID, id, entry)
	operationResult(w, r, status, map[string]int{"id": entryID}, err)
}

func (h *operationsHandler) archiveTimetable(w http.ResponseWriter, r *http.Request) {
	id, ok := optionalID(w, chi.URLParam(r, "id"), "Timetable entry")
	if ok {
		err := h.repo.ArchiveTimetable(r.Context(), operator(r).UserID, id)
		operationResult(w, r, http.StatusNoContent, nil, err)
	}
}
