package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"school-management-backend/internal/models"
	"school-management-backend/internal/service"
)

type AnnouncementHandler struct {
	service *service.AnnouncementService
}

func NewAnnouncementHandler(s *service.AnnouncementService) *AnnouncementHandler {
	return &AnnouncementHandler{service: s}
}

func (h *AnnouncementHandler) Classes(w http.ResponseWriter, r *http.Request) {
	classes, err := h.service.Classes(r.Context(), operator(r))
	operationResult(w, r, http.StatusOK, classes, err)
}

func (h *AnnouncementHandler) ListAnnouncements(w http.ResponseWriter, r *http.Request) {
	limit, offset := 20, 0
	for _, item := range []struct {
		name string
		dest *int
		min  int
		max  int
	}{{"limit", &limit, 1, 100}, {"offset", &offset, 0, 100000}} {
		if raw := r.URL.Query().Get(item.name); raw != "" {
			value, err := strconv.Atoi(raw)
			if err != nil || value < item.min || value > item.max {
				WriteError(w, http.StatusBadRequest, "Invalid announcement pagination")
				return
			}
			*item.dest = value
		}
	}
	id, ok := optionalID(w, r.URL.Query().Get("id"), "Announcement")
	if !ok {
		return
	}
	rows, err := h.service.List(r.Context(), operator(r), limit, offset, id)
	operationResult(w, r, http.StatusOK, rows, err)
}

func (h *AnnouncementHandler) Unread(w http.ResponseWriter, r *http.Request) {
	count, err := h.service.Unread(r.Context(), operator(r))
	operationResult(w, r, http.StatusOK, map[string]int{"count": count}, err)
}

func (h *AnnouncementHandler) MarkRead(w http.ResponseWriter, r *http.Request) {
	id, ok := optionalID(w, chi.URLParam(r, "id"), "Announcement")
	if ok {
		err := h.service.MarkRead(r.Context(), operator(r), id)
		operationResult(w, r, http.StatusNoContent, nil, err)
	}
}

func (h *AnnouncementHandler) SaveAnnouncement(w http.ResponseWriter, r *http.Request) {
	id, ok := optionalID(w, chi.URLParam(r, "id"), "Announcement")
	if !ok {
		return
	}
	var input models.AnnouncementItem
	if !operationInput(w, r, &input) {
		return
	}
	err := h.service.Save(r.Context(), operator(r), id, &input)
	if errors.Is(err, service.ErrAnnouncementContent) {
		WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	status := http.StatusCreated
	if id > 0 {
		status = http.StatusOK
	}
	operationResult(w, r, status, input, err)
}

func (h *AnnouncementHandler) ArchiveAnnouncement(w http.ResponseWriter, r *http.Request) {
	id, ok := optionalID(w, chi.URLParam(r, "id"), "Announcement")
	if ok {
		err := h.service.Archive(r.Context(), operator(r), id)
		operationResult(w, r, http.StatusNoContent, nil, err)
	}
}
