package repository

import (
	"context"
	"crypto/subtle"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"school-management-backend/internal/models"
)

var (
	ErrAuthSession       = errors.New("session expired or invalid")
	ErrAccountExists     = errors.New("an account with that email already exists")
	ErrResetCode         = errors.New("invalid or expired reset code")
	ErrAccountNotFound   = errors.New("account not found")
	ErrAccountPermission = errors.New("insufficient permission to change accounts")
	ErrAccountChange     = errors.New("account change is not allowed")
)

type AuthAccount struct {
	models.User
	Active             bool       `json:"is_active"`
	TeacherRequestedAt *time.Time `json:"teacher_requested_at,omitempty"`
	StudentRequestedAt *time.Time `json:"student_requested_at,omitempty"`
	ArchivedAt         *time.Time `json:"archived_at,omitempty"`
	GoogleSubject      string     `json:"-"`
}

const authAccountColumns = `u.id,u.name,u.email,u.password_hash,u.role,COALESCE(u.phone,''),
	COALESCE(u.avatar_url,''),u.created_at,u.updated_at,u.is_active,u.teacher_requested_at,
	u.student_requested_at,u.archived_at,COALESCE(u.google_subject,'')`

func scanAuthAccount(row pgx.Row) (*AuthAccount, error) {
	var account AuthAccount
	err := row.Scan(&account.ID, &account.Name, &account.Email, &account.PasswordHash, &account.Role,
		&account.Phone, &account.AvatarURL, &account.CreatedAt, &account.UpdatedAt, &account.Active,
		&account.TeacherRequestedAt, &account.StudentRequestedAt, &account.ArchivedAt, &account.GoogleSubject)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &account, nil
}

func (r *UserRepository) AuthAccountByEmail(ctx context.Context, email string) (*AuthAccount, error) {
	return scanAuthAccount(r.db.QueryRow(ctx, `SELECT `+authAccountColumns+` FROM users u WHERE LOWER(BTRIM(u.email))=$1`, email))
}

func (r *UserRepository) AuthAccountByGoogle(ctx context.Context, subject string) (*AuthAccount, error) {
	return scanAuthAccount(r.db.QueryRow(ctx, `SELECT `+authAccountColumns+` FROM users u WHERE u.google_subject=$1`, subject))
}

func (r *UserRepository) CreateAuthAccount(ctx context.Context, u *AuthAccount) error {
	err := r.db.QueryRow(ctx, `
		INSERT INTO users (name,email,password_hash,role,phone,is_active,teacher_requested_at,student_requested_at,google_subject)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULLIF($9,'')) RETURNING id,created_at,updated_at`,
		u.Name, u.Email, u.PasswordHash, u.Role, u.Phone, u.Active, u.TeacherRequestedAt, u.StudentRequestedAt, u.GoogleSubject).
		Scan(&u.ID, &u.CreatedAt, &u.UpdatedAt)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return ErrAccountExists
	}
	return err
}

// Bind the Google subject once. A role or account change between eligibility check and binding aborts the operation.
func (r *UserRepository) BindGoogleAccount(ctx context.Context, account *AuthAccount, subject string) error {
	tag, err := r.db.Exec(ctx, `UPDATE users SET google_subject=$1, updated_at=NOW()
		WHERE id=$2 AND LOWER(BTRIM(email))=LOWER(BTRIM($3)) AND role=$4 AND google_subject IS NULL AND is_active AND archived_at IS NULL`,
		subject, account.ID, account.Email, account.Role)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return ErrAccountExists
		}
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrAuthSession
	}
	account.GoogleSubject = subject
	return nil
}

func (r *UserRepository) RecordSignInAttempt(ctx context.Context, userID int) (bool, error) {
	var attempts int
	err := r.db.QueryRow(ctx, `INSERT INTO auth_login_attempts (user_id,window_started_at,attempts) VALUES ($1,NOW(),1)
		ON CONFLICT (user_id) DO UPDATE SET
			attempts=CASE WHEN auth_login_attempts.window_started_at <= NOW() - INTERVAL '10 minutes'
				THEN 1 ELSE LEAST(auth_login_attempts.attempts+1,13) END,
			window_started_at=CASE WHEN auth_login_attempts.window_started_at <= NOW() - INTERVAL '10 minutes'
				THEN NOW() ELSE auth_login_attempts.window_started_at END
		RETURNING attempts`, userID).Scan(&attempts)
	return attempts <= 12, err
}

func (r *UserRepository) CreateSession(ctx context.Context, account *AuthAccount, id, hash string, expiresAt time.Time) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		current, err := scanAuthAccount(tx.QueryRow(ctx, `SELECT `+authAccountColumns+` FROM users u WHERE u.id=$1 FOR UPDATE`,
			account.ID))
		if err != nil {
			return err
		}
		if current == nil || !current.Active || current.ArchivedAt != nil || current.Role != account.Role ||
			current.PasswordHash != account.PasswordHash || current.GoogleSubject != account.GoogleSubject ||
			current.Email != account.Email {
			return ErrAuthSession
		}
		if _, err = tx.Exec(ctx, `DELETE FROM auth_sessions WHERE user_id=$1 AND expires_at <= NOW()`, account.ID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `INSERT INTO auth_sessions (id,user_id,expires_at) VALUES ($1,$2,$3)`, id, account.ID, expiresAt); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `INSERT INTO auth_refresh_tokens (token_hash,session_id) VALUES ($1,$2)`, hash, id); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `DELETE FROM auth_login_attempts WHERE user_id=$1`, account.ID)
		return err
	})
}

func (r *UserRepository) AuthenticateSession(ctx context.Context, id int, sessionID string) (*models.User, error) {
	var user models.User
	err := r.db.QueryRow(ctx, `SELECT u.id,u.name,u.email,u.role FROM auth_sessions s JOIN users u ON u.id=s.user_id
		WHERE s.id=$1 AND u.id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.is_active AND u.archived_at IS NULL`,
		sessionID, id).Scan(&user.ID, &user.Name, &user.Email, &user.Role)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) RotateSession(ctx context.Context, oldHash, newHash string) (*AuthAccount, string, time.Time, error) {
	var account *AuthAccount
	var sessionID string
	var expiresAt time.Time
	var rotated bool
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var userID int
		err := tx.QueryRow(ctx, `SELECT s.user_id FROM auth_refresh_tokens t JOIN auth_sessions s ON s.id=t.session_id
			WHERE t.token_hash=$1`, oldHash).Scan(&userID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAuthSession
		}
		if err != nil {
			return err
		}
		account, err = scanAuthAccount(tx.QueryRow(ctx, `SELECT `+authAccountColumns+` FROM users u WHERE u.id=$1 FOR UPDATE`, userID))
		if err != nil {
			return err
		}
		if account == nil || !account.Active || account.ArchivedAt != nil {
			return ErrAuthSession
		}
		var consumedAt *time.Time
		err = tx.QueryRow(ctx, `SELECT s.id,s.expires_at,t.consumed_at
			FROM auth_refresh_tokens t JOIN auth_sessions s ON s.id=t.session_id
			WHERE t.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW() FOR UPDATE OF s,t`,
			oldHash).Scan(&sessionID, &expiresAt, &consumedAt)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAuthSession
		}
		if err != nil {
			return err
		}
		if consumedAt != nil {
			_, err = tx.Exec(ctx, `UPDATE auth_sessions SET revoked_at=NOW() WHERE id=$1`, sessionID)
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE auth_refresh_tokens SET consumed_at=NOW() WHERE token_hash=$1`, oldHash); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO auth_refresh_tokens (token_hash,session_id) VALUES ($1,$2)`, newHash, sessionID)
		rotated = err == nil
		return err
	})
	if err == nil && !rotated {
		err = ErrAuthSession
	}
	return account, sessionID, expiresAt, err
}

func (r *UserRepository) RevokeSession(ctx context.Context, hash string) error {
	_, err := r.db.Exec(ctx, `UPDATE auth_sessions SET revoked_at=NOW() WHERE revoked_at IS NULL
		AND id=(SELECT session_id FROM auth_refresh_tokens WHERE token_hash=$1)`, hash)
	return err
}

func (r *UserRepository) SaveResetCode(ctx context.Context, userID int, email, hash string) (bool, error) {
	saved := false
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var active bool
		err := tx.QueryRow(ctx, `SELECT is_active AND archived_at IS NULL FROM users WHERE id=$1 AND LOWER(BTRIM(email))=$2 FOR UPDATE`, userID, email).Scan(&active)
		if errors.Is(err, pgx.ErrNoRows) || err == nil && !active {
			return nil
		}
		if err != nil {
			return err
		}
		var recent bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM password_reset_otps
			WHERE user_id=$1 AND NOT used AND created_at>NOW()-INTERVAL '1 minute')`, userID).Scan(&recent); err != nil || recent {
			return err
		}
		if _, err = tx.Exec(ctx, `DELETE FROM password_reset_otps WHERE user_id=$1 AND created_at < NOW()-INTERVAL '1 day'`, userID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE password_reset_otps SET used=TRUE WHERE user_id=$1 AND NOT used`, userID); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO password_reset_otps (user_id,otp_hash,expires_at) VALUES ($1,$2,NOW()+INTERVAL '10 minutes')`,
			userID, hash)
		saved = err == nil
		return err
	})
	return saved, err
}

func (r *UserRepository) InvalidateResetCode(ctx context.Context, userID int, hash string) error {
	_, err := r.db.Exec(ctx, `UPDATE password_reset_otps SET used=TRUE WHERE user_id=$1 AND otp_hash=$2 AND NOT used`, userID, hash)
	return err
}

func (r *UserRepository) ChangePasswordWithCode(ctx context.Context, userID int, email, codeHash string, hashPassword func() (string, error)) error {
	changed := false
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var active bool
		err := tx.QueryRow(ctx, `SELECT is_active AND archived_at IS NULL FROM users WHERE id=$1 AND LOWER(BTRIM(email))=$2 FOR UPDATE`, userID, email).Scan(&active)
		if errors.Is(err, pgx.ErrNoRows) || err == nil && !active {
			return ErrResetCode
		}
		if err != nil {
			return err
		}
		var id, attempts int
		var hash string
		err = tx.QueryRow(ctx, `SELECT id,otp_hash,attempts FROM password_reset_otps
			WHERE user_id=$1 AND NOT used AND expires_at>NOW() ORDER BY id DESC LIMIT 1 FOR UPDATE`, userID).
			Scan(&id, &hash, &attempts)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrResetCode
		}
		if err != nil {
			return err
		}
		if subtle.ConstantTimeCompare([]byte(hash), []byte(codeHash)) != 1 {
			_, err = tx.Exec(ctx, `UPDATE password_reset_otps SET attempts=attempts+1, used=$2 WHERE id=$1`, id, attempts+1 >= 5)
			return err
		}
		newHash, err := hashPassword()
		if err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2`, newHash, userID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE password_reset_otps SET used=TRUE WHERE user_id=$1 AND NOT used`, userID); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE auth_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL`, userID); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `DELETE FROM auth_login_attempts WHERE user_id=$1`, userID)
		changed = err == nil
		return err
	})
	if err == nil && !changed {
		return ErrResetCode
	}
	return err
}
