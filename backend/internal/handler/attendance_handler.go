package handler

import (
	"errors"
	"net/http"
	"strconv"

	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

type AttendanceHandler struct{ attendanceService *service.AttendanceService }

func NewAttendanceHandler(s *service.AttendanceService) *AttendanceHandler {
	return &AttendanceHandler{attendanceService: s}
}

func (h *AttendanceHandler) GetClassAttendance(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.GetUserFromContext(r.Context())
	id, _ := strconv.Atoi(r.URL.Query().Get("class_id"))
	rows, err := h.attendanceService.GetClassAttendance(r.Context(), id, r.URL.Query().Get("date"), user.Role, user.UserID)
	reply(w, r, http.StatusOK, rows, err)
}

func (h *AttendanceHandler) SaveAttendance(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.GetUserFromContext(r.Context())
	var req models.SaveAttendanceRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid attendance records")
		return
	}
	err := h.attendanceService.SaveAttendance(r.Context(), req, user.Role, user.UserID)
	if errors.Is(err, repository.ErrConflict) {
		WriteError(w, http.StatusConflict, "the roster or attendance changed. Reload the sheet before saving.")
		return
	}
	if err != nil {
		writeRepositoryError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]string{"message": "attendance saved"})
}

func (h *AttendanceHandler) GetMyAttendance(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.GetUserFromContext(r.Context())
	h.studentAttendance(w, r, user.UserID, user.Role, user.UserID)
}

func (h *AttendanceHandler) GetStudentAttendance(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.GetUserFromContext(r.Context())
	id, _ := strconv.Atoi(r.URL.Query().Get("student_id"))
	if id <= 0 {
		WriteError(w, http.StatusBadRequest, "invalid student ID")
		return
	}
	h.studentAttendance(w, r, id, user.Role, user.UserID)
}

func (h *AttendanceHandler) studentAttendance(w http.ResponseWriter, r *http.Request, id int, role string, viewer int) {
	rows, err := h.attendanceService.GetStudentAttendance(r.Context(), id, role, viewer)
	reply(w, r, http.StatusOK, rows, err)
}
