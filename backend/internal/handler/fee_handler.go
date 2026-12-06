package handler

import (
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"

	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type FeeHandler struct{ repo *repository.FeeRepository }

func NewFeeHandler(repo *repository.FeeRepository) *FeeHandler { return &FeeHandler{repo: repo} }

func (h *FeeHandler) RegisterRoutes(router chi.Router) {
	admin := middleware.RequireRoles(models.RoleAdmin)
	reader := middleware.RequireRoles(models.RoleAdmin, models.RoleStudent)
	student := middleware.RequireRoles(models.RoleStudent)
	router.With(reader).Get("/fees", h.list)
	router.With(admin).Post("/fees", h.create)
	router.With(student).Post("/fees/{id}/payment", h.submitPayment)
	router.With(admin).Put("/fees/{id}/review", h.verifyPayment)
	router.With(admin).Get("/fee-schedules", h.listSchedules)
	router.With(admin).Post("/fee-schedules", h.createSchedule)
	router.With(admin).Post("/fee-schedules/{id}/generate", h.generateInvoices)
}

func optionalFeeFilter(w http.ResponseWriter, r *http.Request, name string) (int, bool) {
	raw := r.URL.Query().Get(name)
	if raw == "" {
		return 0, true
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value <= 0 {
		WriteError(w, http.StatusBadRequest, "invalid "+name)
		return 0, false
	}
	return value, true
}

func (h *FeeHandler) list(w http.ResponseWriter, r *http.Request) {
	actor, _ := middleware.GetUserFromContext(r.Context())
	periodID, ok := optionalFeeFilter(w, r, "academic_period_id")
	if !ok {
		return
	}
	studentID := actor.UserID
	if actor.Role == models.RoleAdmin {
		studentID, ok = optionalFeeFilter(w, r, "student_id")
		if !ok {
			return
		}
	}
	items, err := h.repo.List(r.Context(), studentID, periodID)
	if err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, items)
}

func (h *FeeHandler) create(w http.ResponseWriter, r *http.Request) {
	var req models.IssueFeeRequest
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid invoice details")
		return
	}
	req.Title = strings.TrimSpace(req.Title)
	req.Description = strings.TrimSpace(req.Description)
	if req.StudentID <= 0 || req.AcademicPeriodID < 0 || req.SemesterID < 0 ||
		(req.SemesterID > 0 && req.AcademicPeriodID > 0) {
		WriteError(w, http.StatusBadRequest, "select a student and at most one academic period")
		return
	}
	if !validFeeTerms(req.Title, req.Description, req.Amount) {
		WriteError(w, http.StatusBadRequest, "enter an invoice title (1–120 characters), a description of up to 1000 characters, and a positive amount with up to two decimal places")
		return
	}
	if req.DueDate != "" {
		if _, err := time.Parse(time.DateOnly, req.DueDate); err != nil {
			WriteError(w, http.StatusBadRequest, "enter a valid due date")
			return
		}
	}

	actor, _ := middleware.GetUserFromContext(r.Context())
	item, err := h.repo.Create(r.Context(), actor.UserID, req)
	if err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusCreated, item)
}

func (h *FeeHandler) submitPayment(w http.ResponseWriter, r *http.Request) {
	id, ok := readResourceID(w, r, "invoice")
	if !ok {
		return
	}
	var req models.SubmitFeePaymentRequest
	r.Body = http.MaxBytesReader(w, r.Body, 4<<10)
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid payment details")
		return
	}
	req.Reference = strings.TrimSpace(req.Reference)
	length := utf8.RuneCountInString(req.Reference)
	if length < 4 || length > 120 || strings.ContainsFunc(req.Reference, unicode.IsControl) {
		WriteError(w, http.StatusBadRequest, "enter a transfer reference with 4–120 characters")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	if err := h.repo.SubmitPayment(r.Context(), id, actor.UserID, req.Reference); err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]string{"message": "payment reference submitted for school verification"})
}

func (h *FeeHandler) verifyPayment(w http.ResponseWriter, r *http.Request) {
	id, ok := readResourceID(w, r, "invoice")
	if !ok {
		return
	}
	var req models.ReviewFeeRequest
	r.Body = http.MaxBytesReader(w, r.Body, 4<<10)
	if err := DecodeJSON(r, &req); err != nil || req.PaymentID <= 0 || (req.Status != "paid" && req.Status != "due") {
		WriteError(w, http.StatusBadRequest, "select the pending payment and choose whether to verify or reject it")
		return
	}
	req.Note = strings.TrimSpace(req.Note)
	if utf8.RuneCountInString(req.Note) > 300 {
		WriteError(w, http.StatusBadRequest, "payment review notes may contain up to 300 characters")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	if err := h.repo.Verify(r.Context(), id, actor.UserID, req); err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]string{"message": "payment review saved"})
}

func (h *FeeHandler) listSchedules(w http.ResponseWriter, r *http.Request) {
	periodID, ok := optionalFeeFilter(w, r, "academic_period_id")
	if !ok {
		return
	}
	items, err := h.repo.ListSchedules(r.Context(), periodID)
	if err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, items)
}

func (h *FeeHandler) createSchedule(w http.ResponseWriter, r *http.Request) {
	var req models.FeeSchedule
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid fee schedule details")
		return
	}
	req.Title = strings.TrimSpace(req.Title)
	req.Description = strings.TrimSpace(req.Description)
	if req.AcademicPeriodID <= 0 || req.ClassID < 0 || !validFeeTerms(req.Title, req.Description, req.Amount) {
		WriteError(w, http.StatusBadRequest, "select an academic period and enter a fee name and a positive amount with up to two decimal places")
		return
	}
	enrollmentDate, enrollmentErr := time.Parse(time.DateOnly, req.EnrollmentDate)
	dueDate, dueErr := time.Parse(time.DateOnly, req.DueDate)
	if enrollmentErr != nil || dueErr != nil || dueDate.Before(enrollmentDate) {
		WriteError(w, http.StatusBadRequest, "the due date must be on or after the enrollment cutoff")
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	schedule, err := h.repo.CreateSchedule(r.Context(), actor.UserID, req)
	if err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusCreated, schedule)
}

func (h *FeeHandler) generateInvoices(w http.ResponseWriter, r *http.Request) {
	id, ok := readResourceID(w, r, "fee schedule")
	if !ok {
		return
	}
	actor, _ := middleware.GetUserFromContext(r.Context())
	batch, err := h.repo.GenerateInvoices(r.Context(), actor.UserID, id)
	if err != nil {
		writeFeeError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, batch)
}

func validFeeTerms(title, description string, amount float64) bool {
	cents := amount * 100
	return title != "" && utf8.RuneCountInString(title) <= 120 && utf8.RuneCountInString(description) <= 1000 &&
		amount >= 0.01 && amount <= 9999999999.99 && math.Abs(cents-math.Round(cents)) <= 0.000125
}

func writeFeeError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, repository.ErrFeeInput):
		WriteError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, repository.ErrFeeNotFound):
		WriteError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, repository.ErrFeeConflict):
		WriteError(w, http.StatusConflict, err.Error())
	default:
		writeRepositoryError(w, r, err)
	}
}
