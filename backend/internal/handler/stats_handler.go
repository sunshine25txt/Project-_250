package handler

import (
	"net/http"
	"time"
)

func (h *operationsHandler) stats(w http.ResponseWriter, r *http.Request) {
	date, ok := operationDate(w, r.URL.Query().Get("date"), h.schoolDate())
	if !ok {
		return
	}
	periodID, ok := optionalID(w, r.URL.Query().Get("academic_period_id"), "Academic period")
	if !ok {
		return
	}
	stats, err := h.repo.Dashboard(r.Context(), operator(r), date.Format(time.DateOnly), periodID)
	operationResult(w, r, http.StatusOK, stats, err)
}

func (h *operationsHandler) reports(includeSchool bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query()
		until, ok := operationDate(w, query.Get("until"), h.schoolDate())
		if !ok {
			return
		}
		from, ok := operationDate(w, query.Get("from"), until.AddDate(0, 0, -29))
		if !ok {
			return
		}
		if from.After(until) || until.After(from.AddDate(1, 0, 0)) {
			WriteError(w, http.StatusBadRequest, "Choose a reporting period no longer than one year")
			return
		}
		classID, ok := optionalID(w, query.Get("class_id"), "Class")
		if !ok {
			return
		}
		periodID, ok := optionalID(w, query.Get("academic_period_id"), "Academic period")
		if !ok {
			return
		}
		report, err := h.repo.Report(r.Context(), operator(r), from.Format(time.DateOnly), until.Format(time.DateOnly), classID, periodID, includeSchool)
		operationResult(w, r, http.StatusOK, report, err)
	}
}
