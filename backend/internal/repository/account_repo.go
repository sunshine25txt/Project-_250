package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"school-management-backend/internal/models"
)

const accountLifecycleLock = 18403125
const AccountsPageSize = 50

type AccountChange struct {
	Role           *string `json:"role"`
	Active         *bool   `json:"is_active"`
	ApproveTeacher bool    `json:"approve_teacher"`
	ApproveStudent bool    `json:"approve_student"`
}

func (r *UserRepository) HasActiveAdmin(ctx context.Context) (bool, error) {
	var exists bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE role='admin' AND is_active AND archived_at IS NULL)`).Scan(&exists)
	return exists, err
}

func (r *UserRepository) AddInitialAdmin(ctx context.Context, name, email, hash string) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, accountLifecycleLock); err != nil {
			return err
		}
		var exists bool
		err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE role='admin' AND is_active AND archived_at IS NULL)`).Scan(&exists)
		if err != nil || exists {
			return err
		}
		// A retired fixture administrator can be reclaimed only with explicitly supplied setup credentials.
		tag, err := tx.Exec(ctx, `UPDATE users SET name=$1,password_hash=$2,is_active=TRUE,archived_at=NULL,updated_at=NOW()
			WHERE LOWER(BTRIM(email))=$3 AND role='admin' AND password_hash='!' AND archived_at IS NOT NULL`, name, hash, email)
		if err != nil || tag.RowsAffected() > 0 {
			return err
		}
		tag, err = tx.Exec(ctx, `INSERT INTO users (name,email,password_hash,role)
			VALUES ($1,$2,$3,'admin') ON CONFLICT DO NOTHING`, name, email, hash)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrAccountExists
		}
		return nil
	})
}

func (r *UserRepository) ListAccounts(ctx context.Context, query, status string, offset int) ([]AuthAccount, error) {
	rows, err := r.db.Query(ctx, `SELECT `+authAccountColumns+` FROM users u
		WHERE ($1='' OR STRPOS(LOWER(u.name),LOWER($1))>0 OR STRPOS(LOWER(u.email),LOWER($1))>0)
		AND CASE $2
			WHEN 'pending' THEN (u.teacher_requested_at IS NOT NULL OR u.student_requested_at IS NOT NULL) AND u.archived_at IS NULL
			WHEN 'active' THEN u.is_active AND u.archived_at IS NULL
			WHEN 'inactive' THEN NOT u.is_active AND u.teacher_requested_at IS NULL AND u.student_requested_at IS NULL AND u.archived_at IS NULL
			WHEN 'archived' THEN u.archived_at IS NOT NULL
			ELSE TRUE
		END
		ORDER BY (u.teacher_requested_at IS NULL AND u.student_requested_at IS NULL), LOWER(u.name), u.id
		LIMIT $3 OFFSET $4`, query, status, AccountsPageSize+1, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	accounts := make([]AuthAccount, 0)
	for rows.Next() {
		account, err := scanAuthAccount(rows)
		if err != nil {
			return nil, err
		}
		accounts = append(accounts, *account)
	}
	return accounts, rows.Err()
}

func (r *UserRepository) UpdateAccount(ctx context.Context, actorID, accountID int, change AccountChange) (*AuthAccount, error) {
	var account *AuthAccount
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, accountLifecycleLock); err != nil {
			return err
		}
		if change.ApproveStudent {
			if err := lockRoster(ctx, tx); err != nil {
				return err
			}
		}
		var authorized bool
		err := tx.QueryRow(ctx, `SELECT role='admin' AND is_active AND archived_at IS NULL FROM users WHERE id=$1 FOR UPDATE`, actorID).
			Scan(&authorized)
		if errors.Is(err, pgx.ErrNoRows) || err == nil && !authorized {
			return ErrAccountPermission
		}
		if err != nil {
			return err
		}
		account, err = scanAuthAccount(tx.QueryRow(ctx, `SELECT `+authAccountColumns+` FROM users u WHERE u.id=$1 FOR UPDATE`, accountID))
		if err != nil {
			return err
		}
		if account == nil {
			return ErrAccountNotFound
		}
		if account.ArchivedAt != nil {
			return fmt.Errorf("%w: this account is archived", ErrAccountChange)
		}

		role, active := account.Role, account.Active
		teacherRequest, studentRequest := account.TeacherRequestedAt, account.StudentRequestedAt
		action := "account.updated"
		if change.ApproveTeacher {
			if teacherRequest == nil || change.ApproveStudent || change.Active != nil || change.Role != nil {
				return fmt.Errorf("%w: select a pending teacher request to approve", ErrAccountChange)
			}
			role, active, teacherRequest = models.RoleTeacher, true, nil
			action = "account.teacher_approved"
		} else if change.ApproveStudent {
			if studentRequest == nil || change.Active != nil || change.Role != nil {
				return fmt.Errorf("%w: select a pending student request to approve", ErrAccountChange)
			}
			var enrolled bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM enrollments e JOIN classes c ON c.id=e.class_id
				WHERE e.student_id=$1 AND e.ends_on IS NULL AND c.archived_at IS NULL)`, account.ID).Scan(&enrolled); err != nil {
				return err
			}
			if !enrolled {
				return fmt.Errorf("%w: enroll the student in a class before approving the account", ErrAccountChange)
			}
			active, studentRequest = true, nil
			action = "account.student_approved"
		} else if studentRequest != nil {
			return fmt.Errorf("%w: approve the student registration after enrollment", ErrAccountChange)
		} else if teacherRequest != nil {
			if change.Active == nil || *change.Active || change.Role != nil {
				return fmt.Errorf("%w: approve or decline the pending teacher request", ErrAccountChange)
			}
			teacherRequest = nil
			action = "account.teacher_declined"
		} else {
			if change.Role != nil {
				switch *change.Role {
				case models.RoleAdmin, models.RoleTeacher, models.RoleStudent:
					role = *change.Role
				default:
					return fmt.Errorf("%w: select a valid role", ErrAccountChange)
				}
			}
			if change.Active != nil {
				active = *change.Active
			}
		}
		if actorID == accountID && (!active || role != models.RoleAdmin) {
			return fmt.Errorf("%w: you cannot remove your own administrator access", ErrAccountChange)
		}
		if role == account.Role && active == account.Active && teacherRequest == account.TeacherRequestedAt && studentRequest == account.StudentRequestedAt {
			return nil
		}

		account, err = scanAuthAccount(tx.QueryRow(ctx, `UPDATE users u SET role=$1,is_active=$2,teacher_requested_at=$3,student_requested_at=$4,
			updated_at=NOW() WHERE u.id=$5 RETURNING `+authAccountColumns, role, active, teacherRequest, studentRequest, accountID))
		if err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE auth_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL`, accountID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE password_reset_otps SET used=TRUE WHERE user_id=$1 AND NOT used`, accountID); err != nil {
			return err
		}
		return RecordAudit(ctx, tx, actorID, action, "user", accountID)
	})
	return account, err
}
