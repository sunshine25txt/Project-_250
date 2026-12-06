package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

var (
	ErrNotFound  = errors.New("record not found")
	ErrForbidden = errors.New("access denied")
	ErrConflict  = errors.New("record already exists or has changed")
)

type ValidationError string

func (e ValidationError) Error() string { return string(e) }

func RecordAudit(ctx context.Context, tx pgx.Tx, actorID int, action, entityType string, entityID int) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO audit_logs (actor_id, action, entity_type, entity_id) VALUES($1,$2,$3,$4)`,
		actorID, action, entityType, entityID)
	return err
}
