package handler

import (
	"net/http"
	"strconv"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

func ListAudit(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var before int64
		if cursor := r.URL.Query().Get("before_id"); cursor != "" {
			var err error
			before, err = strconv.ParseInt(cursor, 10, 64)
			if err != nil || before <= 0 {
				WriteError(w, http.StatusBadRequest, "invalid audit cursor")
				return
			}
		}
		rows, err := pool.Query(r.Context(), `
			SELECT a.id,a.actor_id,u.name,a.action,a.entity_type,a.entity_id,
			       to_char(a.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')
			FROM audit_logs a JOIN users u ON u.id=a.actor_id
			WHERE ($1::bigint=0 OR a.id<$1) ORDER BY a.id DESC LIMIT 100`, before)
		if err != nil {
			writeRepositoryError(w, r, err)
			return
		}
		result, err := pgx.CollectRows(rows, pgx.RowToStructByPos[models.AuditEvent])
		reply(w, r, http.StatusOK, result, err)
	}
}
