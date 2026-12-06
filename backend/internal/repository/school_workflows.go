package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"school-management-backend/internal/models"
)

const admissionFields = `id, name, email, phone, COALESCE(date_of_birth::text,'') AS date_of_birth,
	gender, father_name, mother_name, guardian_phone, address, notes, status, student_id, created_at, updated_at`

func (r *OperationsRepository) Admissions(ctx context.Context, status string) ([]models.Admission, error) {
	rows, err := r.db.Query(ctx, `SELECT `+admissionFields+` FROM admissions
		WHERE ($1='' OR status=$1) ORDER BY created_at DESC, id DESC`, status)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.Admission])
}

func (r *OperationsRepository) SaveAdmission(ctx context.Context, actorID int, input models.AdmissionInput) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO admissions(name,email,phone,date_of_birth,gender,father_name,mother_name,guardian_phone,address,notes)
		VALUES($1,$2,$3,NULLIF($4,'')::date,$5,$6,$7,$8,$9,$10) RETURNING id`,
		input.Name, input.Email, input.Phone, input.DateOfBirth, input.Gender, input.FatherName, input.MotherName,
		input.GuardianPhone, input.Address, input.Notes).Scan(&id)
	if isUniqueViolation(err) {
		return 0, ErrOperationConflict
	}
	if err != nil {
		return 0, err
	}
	if err := RecordAudit(ctx, tx, actorID, "create", "admission", id); err != nil {
		return 0, err
	}
	return id, tx.Commit(ctx)
}

func (r *OperationsRepository) ReviewAdmission(ctx context.Context, actorID, id int, status string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	row, err := tx.Exec(ctx, `UPDATE admissions SET status=$2, updated_at=NOW() WHERE id=$1 AND status='pending'`, id, status)
	if err != nil {
		return err
	}
	if row.RowsAffected() == 0 {
		return ErrOperationConflict
	}
	if err := RecordAudit(ctx, tx, actorID, status, "admission", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *OperationsRepository) TeacherAttendance(ctx context.Context, actor *models.JWTClaims, date string) ([]models.TeacherAttendance, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id AS teacher_id, u.name AS teacher_name, COALESCE(a.status,'') AS status
		FROM users u LEFT JOIN teacher_attendance a ON a.teacher_id=u.id AND a.date=$3::date
		WHERE ($2='admin' AND (a.teacher_id IS NOT NULL OR (u.role='teacher' AND u.is_active AND u.archived_at IS NULL))
		    OR $2='teacher' AND u.id=$1)
		ORDER BY u.name,u.id`, actor.UserID, actor.Role, date)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.TeacherAttendance])
}

func (r *OperationsRepository) SaveTeacherAttendance(ctx context.Context, actorID int, date string, records []models.TeacherAttendance) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	ids, statuses := make([]int, len(records)), make([]string, len(records))
	for i, record := range records {
		ids[i], statuses[i] = record.TeacherID, record.Status
	}
	tag, err := tx.Exec(ctx, `
		INSERT INTO teacher_attendance(teacher_id,date,status,marked_by)
		SELECT input.id, $1::date, input.status, $2
		FROM unnest($3::integer[], $4::text[]) AS input(id,status)
		JOIN users u ON u.id=input.id
		WHERE (u.role='teacher' AND u.is_active AND u.archived_at IS NULL)
			OR EXISTS(SELECT 1 FROM teacher_attendance a WHERE a.teacher_id=u.id AND a.date=$1::date)
		ORDER BY input.id
		ON CONFLICT (teacher_id,date) DO UPDATE
		SET status=EXCLUDED.status,marked_by=EXCLUDED.marked_by,updated_at=clock_timestamp()`, date, actorID, ids, statuses)
	if err != nil {
		return err
	}
	if tag.RowsAffected() != int64(len(records)) {
		return ErrOperationConflict
	}
	for _, id := range ids {
		if err := RecordAudit(ctx, tx, actorID, "mark", "teacher_attendance", id); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *OperationsRepository) Leave(ctx context.Context, actor *models.JWTClaims) ([]models.LeaveRequest, error) {
	rows, err := r.db.Query(ctx, `
		SELECT l.id,l.user_id,u.name AS user_name,l.starts_on::text,l.ends_on::text,l.reason,l.status,
			l.reviewed_by,l.reviewed_at,l.created_at
		FROM leave_requests l JOIN users u ON u.id=l.user_id
		WHERE $2='admin' OR l.user_id=$1
		ORDER BY l.created_at DESC,l.id DESC`, actor.UserID, actor.Role)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.LeaveRequest])
}

func (r *OperationsRepository) RequestLeave(ctx context.Context, actorID, userID int, starts, ends, reason string) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	var user int
	err = tx.QueryRow(ctx, `SELECT id FROM users WHERE id=$1 AND is_active AND archived_at IS NULL FOR NO KEY UPDATE`, userID).Scan(&user)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrOperationNotFound
	}
	if err != nil {
		return 0, err
	}
	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO leave_requests(user_id,starts_on,ends_on,reason)
		SELECT $1,$2::date,$3::date,$4 WHERE NOT EXISTS (
			SELECT 1 FROM leave_requests WHERE user_id=$1 AND status<>'rejected'
				AND starts_on<=$3::date AND ends_on>=$2::date)
		RETURNING id`, userID, starts, ends, reason).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrOperationConflict
	}
	if err != nil {
		return 0, err
	}
	if err := RecordAudit(ctx, tx, actorID, "request", "leave_request", id); err != nil {
		return 0, err
	}
	return id, tx.Commit(ctx)
}

func (r *OperationsRepository) ReviewLeave(ctx context.Context, actorID, id int, decision string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	tag, err := tx.Exec(ctx, `UPDATE leave_requests SET status=$3, reviewed_by=$2, reviewed_at=NOW()
		WHERE id=$1 AND user_id<>$2 AND status='pending'`, id, actorID, decision)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrOperationConflict
	}
	if err := RecordAudit(ctx, tx, actorID, decision, "leave_request", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *OperationsRepository) RecordedAttendance(ctx context.Context, actor *models.JWTClaims, classID int, date string) ([]models.AttendanceRecord, error) {
	rows, err := r.db.Query(ctx, `
		SELECT a.id, a.class_id, a.student_id, u.name, a.date::text, a.status, COALESCE(a.remarks,''), COALESCE(a.created_at,a.updated_at)
		FROM attendance a JOIN classes c ON c.id=a.class_id JOIN users u ON u.id=a.student_id
		WHERE a.class_id=$3 AND a.date=$4::date AND ($2='admin' OR $2='teacher' AND c.teacher_id=$1)
		ORDER BY u.name, u.id`, actor.UserID, actor.Role, classID, date)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	records := make([]models.AttendanceRecord, 0)
	for rows.Next() {
		var a models.AttendanceRecord
		if err := rows.Scan(&a.ID, &a.ClassID, &a.StudentID, &a.StudentName, &a.Date, &a.Status, &a.Remarks, &a.CreatedAt); err != nil {
			return nil, err
		}
		records = append(records, a)
	}
	return records, rows.Err()
}

func (r *OperationsRepository) Corrections(ctx context.Context, actor *models.JWTClaims) ([]models.AttendanceCorrection, error) {
	rows, err := r.db.Query(ctx, `
		SELECT request.id, request.attendance_id, student.name AS student_name,
			concat_ws(' · ', class.name, NULLIF(class.section,'')) AS class_name,
			a.date::text, requester.name AS requester_name, request.original_status,
			request.new_status, request.reason, request.status, request.created_at
		FROM attendance_corrections request JOIN attendance a ON a.id=request.attendance_id
		JOIN users student ON student.id=a.student_id JOIN classes class ON class.id=a.class_id
		JOIN users requester ON requester.id=request.requested_by
		WHERE $2='admin' OR $2='teacher' AND requester.id=$1 AND class.teacher_id=$1
		ORDER BY request.created_at DESC,request.id DESC`, actor.UserID, actor.Role)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.AttendanceCorrection])
}

func (r *OperationsRepository) RequestCorrection(ctx context.Context, actor *models.JWTClaims, attendanceID int, original, status, reason string) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO attendance_corrections(attendance_id,requested_by,original_updated_at,original_status,new_status,reason)
	SELECT a.id,$1,a.updated_at,a.status,$4::text,$5 FROM attendance a JOIN classes c ON c.id=a.class_id
	WHERE a.id=$3 AND a.status=$6 AND a.status<>$4::text AND ($2='admin' OR $2='teacher' AND c.teacher_id=$1)
		FOR SHARE OF a,c
		RETURNING id`, actor.UserID, actor.Role, attendanceID, status, reason, original).Scan(&id)
	if isUniqueViolation(err) || errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrOperationConflict
	}
	if err != nil {
		return 0, err
	}
	if err := RecordAudit(ctx, tx, actor.UserID, "request", "attendance_correction", id); err != nil {
		return 0, err
	}
	return id, tx.Commit(ctx)
}

func (r *OperationsRepository) ReviewCorrection(ctx context.Context, actorID, id int, decision string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	tag, err := tx.Exec(ctx, `UPDATE attendance_corrections SET status=$3,reviewed_by=$2,reviewed_at=NOW()
		WHERE id=$1 AND status='pending'`, id, actorID, decision)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrOperationConflict
	}
	if decision == "approved" {
		tag, err := tx.Exec(ctx, `UPDATE attendance a SET status=r.new_status,updated_at=clock_timestamp()
			FROM attendance_corrections r
			WHERE r.id=$1 AND a.id=r.attendance_id AND a.status=r.original_status AND a.updated_at=r.original_updated_at`, id)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrOperationConflict
		}
	}
	if err := RecordAudit(ctx, tx, actorID, decision, "attendance_correction", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func isUniqueViolation(err error) bool {
	var dbError *pgconn.PgError
	return errors.As(err, &dbError) && dbError.Code == "23505"
}
