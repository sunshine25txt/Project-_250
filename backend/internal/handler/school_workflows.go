package handler

import (
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/models"
)

func (h *operationsHandler) listAdmissions(w http.ResponseWriter, r *http.Request) {
	status := r.URL.Query().Get("status")
	switch status {
	case "", "pending", "approved", "rejected", "admitted":
	default:
		WriteError(w, http.StatusBadRequest, "Invalid application status")
		return
	}
	applications, err := h.repo.Admissions(r.Context(), status)
	operationResult(w, r, http.StatusOK, applications, err)
}

func (h *operationsHandler) createAdmission(w http.ResponseWriter, r *http.Request) {
	var input models.AdmissionInput
	if !operationInput(w, r, &input) {
		return
	}
	input.Name, input.Email = strings.TrimSpace(input.Name), strings.ToLower(strings.TrimSpace(input.Email))
	address, err := mail.ParseAddress(input.Email)
	if input.Name == "" || err != nil || address.Address != input.Email {
		WriteError(w, http.StatusBadRequest, "Applicant name and a valid email address are required")
		return
	}
	for _, field := range []struct {
		label string
		value string
		max   int
	}{
		{"Name", input.Name, 100}, {"Email", input.Email, 150},
		{"Phone", input.Phone, 30}, {"Gender", input.Gender, 30},
		{"Father’s name", input.FatherName, 100}, {"Mother’s name", input.MotherName, 100},
		{"Guardian phone", input.GuardianPhone, 30}, {"Address", input.Address, 1500}, {"Notes", input.Notes, 1500},
	} {
		if utf8.RuneCountInString(field.value) > field.max {
			WriteError(w, http.StatusBadRequest, field.label+" is too long")
			return
		}
	}
	if input.DateOfBirth != "" {
		dob, ok := operationDate(w, input.DateOfBirth, time.Time{})
		if !ok {
			return
		}
		if dob.After(h.schoolDate()) {
			WriteError(w, http.StatusBadRequest, "Date of birth cannot be in the future")
			return
		}
	}
	id, err := h.repo.SaveAdmission(r.Context(), operator(r).UserID, input)
	operationResult(w, r, http.StatusCreated, map[string]int{"id": id}, err)
}

func decisionInput(w http.ResponseWriter, r *http.Request) (int, string, bool) {
	id, ok := optionalID(w, chi.URLParam(r, "id"), "Record")
	if !ok {
		return 0, "", false
	}
	var input struct {
		Status string `json:"status"`
	}
	if !operationInput(w, r, &input) {
		return 0, "", false
	}
	if input.Status != "approved" && input.Status != "rejected" {
		WriteError(w, http.StatusBadRequest, "Choose approved or rejected")
		return 0, "", false
	}
	return id, input.Status, true
}

func (h *operationsHandler) reviewAdmission(w http.ResponseWriter, r *http.Request) {
	id, status, ok := decisionInput(w, r)
	if ok {
		err := h.repo.ReviewAdmission(r.Context(), operator(r).UserID, id, status)
		operationResult(w, r, http.StatusNoContent, nil, err)
	}
}

func (h *operationsHandler) teacherAttendance(w http.ResponseWriter, r *http.Request) {
	date, ok := operationDate(w, r.URL.Query().Get("date"), h.schoolDate())
	if !ok {
		return
	}
	rows, err := h.repo.TeacherAttendance(r.Context(), operator(r), date.Format(time.DateOnly))
	operationResult(w, r, http.StatusOK, rows, err)
}

func validAttendanceStatus(status string) bool {
	return status == "present" || status == "absent" || status == "late" || status == "excused"
}

func (h *operationsHandler) saveTeacherAttendance(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Date    string                     `json:"date"`
		Records []models.TeacherAttendance `json:"records"`
	}
	if !operationInput(w, r, &input) {
		return
	}
	date, ok := operationDate(w, input.Date, time.Time{})
	if !ok {
		return
	}
	if len(input.Records) == 0 || len(input.Records) > 1000 || date.After(h.schoolDate()) {
		WriteError(w, http.StatusBadRequest, "Enter attendance for 1 to 1000 teachers on a current or previous date")
		return
	}
	seen := make(map[int]bool, len(input.Records))
	for _, row := range input.Records {
		if seen[row.TeacherID] || !validOperationID(row.TeacherID) || !validAttendanceStatus(row.Status) {
			WriteError(w, http.StatusBadRequest, "Enter one valid status per teacher")
			return
		}
		seen[row.TeacherID] = true
	}
	err := h.repo.SaveTeacherAttendance(r.Context(), operator(r).UserID, input.Date, input.Records)
	operationResult(w, r, http.StatusNoContent, nil, err)
}

func (h *operationsHandler) leaveRequests(w http.ResponseWriter, r *http.Request) {
	rows, err := h.repo.Leave(r.Context(), operator(r))
	operationResult(w, r, http.StatusOK, rows, err)
}

func (h *operationsHandler) requestLeave(w http.ResponseWriter, r *http.Request) {
	var input struct {
		UserID   int    `json:"user_id"`
		StartsOn string `json:"starts_on"`
		EndsOn   string `json:"ends_on"`
		Reason   string `json:"reason"`
	}
	if !operationInput(w, r, &input) {
		return
	}
	actor := operator(r)
	if input.UserID == 0 {
		input.UserID = actor.UserID
	}
	if actor.Role != models.RoleAdmin && input.UserID != actor.UserID {
		WriteError(w, http.StatusForbidden, "You can only request leave for your own account")
		return
	}
	if !validOperationID(input.UserID) {
		WriteError(w, http.StatusBadRequest, "Choose an account for the leave request")
		return
	}
	starts, ok := operationDate(w, input.StartsOn, time.Time{})
	if !ok {
		return
	}
	ends, ok := operationDate(w, input.EndsOn, time.Time{})
	if !ok {
		return
	}
	input.Reason = strings.TrimSpace(input.Reason)
	if input.Reason == "" || utf8.RuneCountInString(input.Reason) > 1000 || ends.Before(starts) {
		WriteError(w, http.StatusBadRequest, "Enter a reason and a leave end date on or after the start date")
		return
	}
	id, err := h.repo.RequestLeave(r.Context(), actor.UserID, input.UserID, input.StartsOn, input.EndsOn, input.Reason)
	operationResult(w, r, http.StatusCreated, map[string]int{"id": id}, err)
}

func (h *operationsHandler) reviewLeave(w http.ResponseWriter, r *http.Request) {
	id, status, ok := decisionInput(w, r)
	if ok {
		err := h.repo.ReviewLeave(r.Context(), operator(r).UserID, id, status)
		operationResult(w, r, http.StatusNoContent, nil, err)
	}
}

func (h *operationsHandler) correctionRecords(w http.ResponseWriter, r *http.Request) {
	class, ok := optionalID(w, r.URL.Query().Get("class_id"), "Class")
	if !ok {
		return
	}
	if class == 0 {
		WriteError(w, http.StatusBadRequest, "Choose a class")
		return
	}
	date, ok := operationDate(w, r.URL.Query().Get("date"), h.schoolDate())
	if !ok {
		return
	}
	rows, err := h.repo.RecordedAttendance(r.Context(), operator(r), class, date.Format(time.DateOnly))
	operationResult(w, r, http.StatusOK, rows, err)
}

func (h *operationsHandler) corrections(w http.ResponseWriter, r *http.Request) {
	rows, err := h.repo.Corrections(r.Context(), operator(r))
	operationResult(w, r, http.StatusOK, rows, err)
}

func (h *operationsHandler) requestCorrection(w http.ResponseWriter, r *http.Request) {
	var input struct {
		AttendanceID   int    `json:"attendance_id"`
		OriginalStatus string `json:"original_status"`
		NewStatus      string `json:"new_status"`
		Reason         string `json:"reason"`
	}
	if !operationInput(w, r, &input) {
		return
	}
	input.Reason = strings.TrimSpace(input.Reason)
	if !validOperationID(input.AttendanceID) || !validAttendanceStatus(input.OriginalStatus) || !validAttendanceStatus(input.NewStatus) ||
		input.OriginalStatus == input.NewStatus || input.Reason == "" || utf8.RuneCountInString(input.Reason) > 1000 {
		WriteError(w, http.StatusBadRequest, "Choose a recorded attendance entry, a different status and a reason")
		return
	}
	id, err := h.repo.RequestCorrection(r.Context(), operator(r), input.AttendanceID, input.OriginalStatus, input.NewStatus, input.Reason)
	operationResult(w, r, http.StatusCreated, map[string]int{"id": id}, err)
}

func (h *operationsHandler) reviewCorrection(w http.ResponseWriter, r *http.Request) {
	id, status, ok := decisionInput(w, r)
	if ok {
		err := h.repo.ReviewCorrection(r.Context(), operator(r).UserID, id, status)
		operationResult(w, r, http.StatusNoContent, nil, err)
	}
}
