package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type AttendanceRepository struct{ db *pgxpool.Pool }

func NewAttendanceRepository(db *pgxpool.Pool) *AttendanceRepository {
	return &AttendanceRepository{db: db}
}

func attendanceClass(ctx context.Context, tx pgx.Tx, classID int, date, role string, viewer int, write bool) error {
	var allowed bool
	err := tx.QueryRow(ctx, `
		SELECT $2::text::date<=CURRENT_DATE
		   AND (p.id IS NULL OR ($2::text::date BETWEEN p.starts_on AND p.ends_on AND (NOT $5 OR p.status='active')))
		   AND (NOT $5 OR c.archived_at IS NULL)
		FROM classes c LEFT JOIN academic_periods p ON p.id=c.academic_period_id
		WHERE c.id=$1 AND ($3='admin' OR ($3='teacher' AND c.teacher_id=$4 AND c.archived_at IS NULL))
		FOR SHARE OF c`, classID, date, role, viewer, write).Scan(&allowed)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrForbidden
	}
	if err != nil {
		return err
	}
	if !allowed {
		return ValidationError("attendance date must be within the class semester and cannot be in the future")
	}
	return nil
}

const rosterSQL = `
	WITH roster AS (
		SELECT DISTINCT ON (e.student_id) e.student_id,e.id,e.enrolled_at
		FROM enrollments e
		WHERE e.class_id=$1 AND e.starts_on <= $2::text::date
			AND (e.ends_on IS NULL OR e.ends_on > $2::text::date)
		ORDER BY e.student_id,e.starts_on DESC,e.id DESC
	), recorded AS (
		SELECT id,student_id,status,remarks,created_at,updated_at FROM attendance
		WHERE class_id=$1 AND date=$2::text::date
	)
	SELECT COALESCE(a.id,0) AS id,$1::int AS class_id,u.id AS student_id,u.name AS student_name,
	       $2::text AS date,COALESCE(a.status,'') AS status,COALESCE(a.remarks,'') AS remarks,
	       COALESCE(a.created_at,e.enrolled_at,NOW()) AS created_at,COALESCE(e.id,0) AS enrollment_id,a.updated_at
	FROM roster e FULL JOIN recorded a USING(student_id)
	JOIN users u ON u.id=COALESCE(e.student_id,a.student_id)
	ORDER BY u.name,u.id`

func scanAttendance(row pgx.CollectableRow) (models.AttendanceRecord, error) {
	var a models.AttendanceRecord
	err := row.Scan(&a.ID, &a.ClassID, &a.StudentID, &a.StudentName, &a.Date, &a.Status, &a.Remarks, &a.CreatedAt, &a.EnrollmentID, &a.UpdatedAt)
	return a, err
}

func (r *AttendanceRepository) GetRoster(ctx context.Context, classID int, date, role string, viewer int) ([]models.AttendanceRecord, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	if err := attendanceClass(ctx, tx, classID, date, role, viewer, false); err != nil {
		return nil, err
	}
	rows, err := tx.Query(ctx, rosterSQL, classID, date)
	if err != nil {
		return nil, err
	}
	roster, err := pgx.CollectRows(rows, scanAttendance)
	if err != nil {
		return nil, err
	}
	return roster, tx.Commit(ctx)
}

func (r *AttendanceRepository) UpsertBatch(ctx context.Context, req models.SaveAttendanceRequest, role string, actor int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	if err := attendanceClass(ctx, tx, req.ClassID, req.Date, role, actor, true); err != nil {
		return err
	}
	studentIDs := make([]int, len(req.Records))
	enrollmentIDs := make([]int, len(req.Records))
	statuses := make([]string, len(req.Records))
	remarks := make([]string, len(req.Records))
	versions := make([]string, len(req.Records))
	for i, rec := range req.Records {
		studentIDs[i], enrollmentIDs[i], statuses[i], remarks[i] = rec.StudentID, rec.EnrollmentID, rec.Status, rec.Remarks
		if rec.UpdatedAt != nil {
			versions[i] = rec.UpdatedAt.UTC().Format("2006-01-02T15:04:05.999999Z07:00")
		}
	}
	tag, err := tx.Exec(ctx, `
		WITH input AS (
			SELECT student_id,enrollment_id,status,remarks,NULLIF(version,'')::timestamptz AS previous
			FROM unnest($3::int[],$4::int[],$5::text[],$6::text[],$7::text[])
			AS d(student_id,enrollment_id,status,remarks,version)
		), roster AS (
			SELECT DISTINCT ON (student_id) student_id,id FROM enrollments
			WHERE class_id=$1 AND starts_on<=$2::text::date AND (ends_on IS NULL OR ends_on>$2::text::date)
			ORDER BY student_id,starts_on DESC,id DESC
		)
		INSERT INTO attendance(class_id,date,student_id,enrollment_id,status,remarks)
		SELECT $1,$2::text::date,i.student_id,i.enrollment_id,i.status,i.remarks
		FROM input i JOIN roster e ON e.student_id=i.student_id AND e.id=i.enrollment_id
		LEFT JOIN attendance a ON a.class_id=$1 AND a.student_id=i.student_id AND a.date=$2::text::date
		WHERE (SELECT count(*) FROM roster) = cardinality($3::int[]) AND a.updated_at IS NOT DISTINCT FROM i.previous
		ON CONFLICT(class_id,student_id,date) DO UPDATE
		SET status=EXCLUDED.status,remarks=EXCLUDED.remarks,enrollment_id=EXCLUDED.enrollment_id,updated_at=clock_timestamp()
		WHERE attendance.updated_at = (SELECT previous FROM input WHERE student_id=EXCLUDED.student_id)`,
		req.ClassID, req.Date, studentIDs, enrollmentIDs, statuses, remarks, versions)
	if err != nil {
		return err
	}
	if tag.RowsAffected() != int64(len(req.Records)) {
		return ErrConflict
	}
	if err := RecordAudit(ctx, tx, actor, "record_attendance", "class", req.ClassID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *AttendanceRepository) FindByStudent(ctx context.Context, studentID int, role string, viewer int) ([]models.AttendanceRecord, error) {
	if role == models.RoleStudent && studentID != viewer {
		return nil, ErrForbidden
	}
	rows, err := r.db.Query(ctx, `
		SELECT a.id,a.class_id,a.student_id,u.name,a.date::text,a.status,COALESCE(a.remarks,''),
		       a.created_at,COALESCE(a.enrollment_id,0),a.updated_at
		FROM attendance a JOIN users u ON u.id=a.student_id JOIN classes c ON c.id=a.class_id
		WHERE a.student_id=$1 AND ($2 IN ('admin','student') OR
			($2='teacher' AND c.teacher_id=$3 AND c.archived_at IS NULL))
		ORDER BY a.date DESC,a.id DESC`, studentID, role, viewer)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanAttendance)
}
