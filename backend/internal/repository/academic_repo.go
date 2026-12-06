package repository

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type AcademicRepository struct{ db *pgxpool.Pool }

func NewAcademicRepository(db *pgxpool.Pool) *AcademicRepository {
	return &AcademicRepository{db: db}
}

func (r *AcademicRepository) Years(ctx context.Context) ([]models.AcademicYear, error) {
	rows, err := r.db.Query(ctx, "SELECT id,name,starts_on::text,ends_on::text FROM academic_years ORDER BY starts_on DESC")
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[models.AcademicYear])
}

func (r *AcademicRepository) Periods(ctx context.Context) ([]models.AcademicPeriod, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id,academic_year_id,term_no,name,starts_on::text,ends_on::text,status
		FROM academic_periods ORDER BY starts_on DESC`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[models.AcademicPeriod])
}

func (r *AcademicRepository) EnrollmentHistory(ctx context.Context, studentID int) ([]models.EnrollmentHistory, error) {
	rows, err := r.db.Query(ctx, `
		SELECT e.id,c.id,c.name || ' · ' || c.section,COALESCE(p.name,''),e.starts_on::text,COALESCE(e.ends_on::text,'')
		FROM enrollments e JOIN classes c ON c.id=e.class_id
		LEFT JOIN academic_periods p ON p.id=c.academic_period_id
		WHERE e.student_id=$1 ORDER BY e.starts_on DESC,e.id DESC`, studentID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[models.EnrollmentHistory])
}

func (r *AcademicRepository) PromotionCandidates(ctx context.Context, classID int) ([]models.UserResponse, error) {
	rows, err := r.db.Query(ctx, `
		WITH source AS (
			SELECT c.id,LEAST(CURRENT_DATE,p.ends_on,c.archived_at::date) AS roster_date
			FROM classes c LEFT JOIN academic_periods p ON p.id=c.academic_period_id WHERE c.id=$1
		)
		SELECT DISTINCT u.id,u.name
		FROM source c JOIN enrollments e ON e.class_id=c.id JOIN users u ON u.id=e.student_id
		WHERE e.starts_on<=c.roster_date AND (e.ends_on IS NULL OR e.ends_on>c.roster_date)
		  AND u.role='student' AND u.archived_at IS NULL AND u.teacher_requested_at IS NULL
		  AND (u.is_active OR u.student_requested_at IS NOT NULL)
		ORDER BY u.name,u.id`, classID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.UserResponse, error) {
		var student models.UserResponse
		err := row.Scan(&student.ID, &student.Name)
		return student, err
	})
}

func (r *AcademicRepository) CreateYear(ctx context.Context, actor int, year models.AcademicYear) (models.AcademicYear, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return year, err
	}
	defer tx.Rollback(ctx)
	err = tx.QueryRow(ctx, `
		INSERT INTO academic_years(name,starts_on,ends_on) VALUES($1,$2::text::date,$3::text::date) RETURNING id`,
		year.Name, year.StartsOn, year.EndsOn).Scan(&year.ID)
	if err != nil {
		return year, err
	}
	if err := RecordAudit(ctx, tx, actor, "create", "academic_year", year.ID); err != nil {
		return year, err
	}
	return year, tx.Commit(ctx)
}

func (r *AcademicRepository) CreatePeriod(ctx context.Context, actor int, period models.AcademicPeriod) (models.AcademicPeriod, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return period, err
	}
	defer tx.Rollback(ctx)
	err = tx.QueryRow(ctx, `
		INSERT INTO academic_periods(academic_year_id,term_no,name,starts_on,ends_on)
		SELECT id,$2,$3,$4::text::date,$5::text::date FROM academic_years
		WHERE id=$1 AND $4::text::date >= starts_on AND $5::text::date <= ends_on
		RETURNING id,status`,
		period.AcademicYearID, period.TermNo, period.Name, period.StartsOn, period.EndsOn).Scan(&period.ID, &period.Status)
	if errors.Is(err, pgx.ErrNoRows) {
		return period, ValidationError("semester dates must fall within the academic year")
	}
	if err != nil {
		return period, err
	}
	if err := RecordAudit(ctx, tx, actor, "create", "academic_period", period.ID); err != nil {
		return period, err
	}
	return period, tx.Commit(ctx)
}

// Roster changes and attendance writes share this lock so enrollment validation and writes see one consistent roster.
func lockRoster(ctx context.Context, tx pgx.Tx) error {
	_, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(803510027)")
	return err
}

func (r *AcademicRepository) Transition(ctx context.Context, actor, id int, target string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	var status string
	var inProgress, ended bool
	err = tx.QueryRow(ctx, `
		SELECT status,CURRENT_DATE BETWEEN starts_on AND ends_on,CURRENT_DATE > ends_on
		FROM academic_periods WHERE id=$1 FOR UPDATE`, id).Scan(&status, &inProgress, &ended)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	if status == target {
		return tx.Commit(ctx)
	}
	if target == "active" && status == "planned" && inProgress {
		rows, err := tx.Query(ctx, `
			UPDATE academic_periods SET status='closed' WHERE status='active' AND ends_on < CURRENT_DATE RETURNING id`)
		if err != nil {
			return err
		}
		closed, err := pgx.CollectRows(rows, pgx.RowTo[int])
		if err != nil {
			return err
		}
		for _, closedID := range closed {
			if err := RecordAudit(ctx, tx, actor, "closed", "academic_period", closedID); err != nil {
				return err
			}
		}
	} else if target != "closed" || status != "active" || !ended {
		return ValidationError("activate a planned semester during its date range or close an ended active semester")
	}
	if _, err := tx.Exec(ctx, "UPDATE academic_periods SET status=$2 WHERE id=$1", id, target); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE enrollments e SET ends_on=p.ends_on+1
		FROM classes c JOIN academic_periods p ON p.id=c.academic_period_id
		WHERE e.class_id=c.id AND p.status='closed'
		  AND (e.ends_on IS NULL OR e.ends_on>p.ends_on+1) AND e.starts_on<=p.ends_on
	`); err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor, target, "academic_period", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *AcademicRepository) MoveStudents(ctx context.Context, actor int, req models.MoveStudentsRequest) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	for _, studentID := range req.StudentIDs {
		if err := moveEnrollment(ctx, tx, actor, studentID, req.ClassID, req.EffectiveOn, models.EnrollmentDetails{}, false); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func moveEnrollment(ctx context.Context, tx pgx.Tx, actor, studentID, classID int, date string, details models.EnrollmentDetails, requireActive bool) error {
	var validStudent bool
	if err := tx.QueryRow(ctx, `
		SELECT role='student' AND archived_at IS NULL AND
		    (is_active OR (student_requested_at IS NOT NULL AND teacher_requested_at IS NULL))
		FROM users WHERE id=$1 FOR UPDATE`, studentID).Scan(&validStudent); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ValidationError("student account is unavailable")
		}
		return err
	}
	if !validStudent {
		return ValidationError("student account is unavailable")
	}
	var periodStatus, effective string
	var dateAllowed bool
	err := tx.QueryRow(ctx, `
		SELECT COALESCE(p.status,''), d.effective::text AS effective,
		       d.effective >= CURRENT_DATE AND (p.id IS NULL OR d.effective BETWEEN p.starts_on AND p.ends_on)
		FROM classes c LEFT JOIN academic_periods p ON p.id=c.academic_period_id
		CROSS JOIN LATERAL (SELECT COALESCE(NULLIF($2,'')::date, GREATEST(CURRENT_DATE,p.starts_on)) AS effective) d
		WHERE c.id=$1 AND c.archived_at IS NULL`, classID, date).Scan(&periodStatus, &effective, &dateAllowed)
	if errors.Is(err, pgx.ErrNoRows) {
		return ValidationError("select a class that is open for enrollment")
	}
	if err != nil {
		return err
	}
	if !dateAllowed || periodStatus == "closed" || requireActive && periodStatus != "active" {
		return ValidationError("enrollment must start during the target semester and cannot be backdated")
	}
	var currentID, currentClass int
	var group, roll, optional string
	var optionalID *int
	var spansEffective bool
	err = tx.QueryRow(ctx, `
		SELECT e.id,e.class_id,e.academic_group,e.roll_number,e.optional_subject,e.optional_subject_id,
		       (e.ends_on IS NULL OR e.ends_on>$2::text::date) AS spans_effective
		FROM enrollments e
		WHERE e.student_id=$1 AND e.starts_on<=$2::text::date AND (e.ends_on IS NULL OR e.ends_on>e.starts_on)
		ORDER BY spans_effective DESC,
		         (e.class_id=$3 AND (e.ends_on IS NULL OR e.ends_on>$2::text::date)) DESC,
		         e.starts_on DESC,e.id DESC LIMIT 1`,
		studentID, effective, classID).Scan(&currentID, &currentClass, &group, &roll, &optional, &optionalID, &spansEffective)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	sameEnrollment := spansEffective && currentClass == classID
	if details.AcademicGroup != nil {
		group = strings.TrimSpace(*details.AcademicGroup)
	}
	if group == "" {
		group = "General"
	}
	if details.RollNumber != nil {
		roll = strings.TrimSpace(*details.RollNumber)
	}
	if details.OptionalSubject != nil {
		optional = strings.TrimSpace(*details.OptionalSubject)
		optionalID = nil
	}
	if (optional != "" || optionalID != nil) && (!sameEnrollment || details.OptionalSubject != nil || details.AcademicGroup != nil) {
		var subjectID int
		err = tx.QueryRow(ctx, `
			SELECT s.id,s.course_code FROM class_subjects cs JOIN curriculum_courses s ON s.id=cs.subject_id
			WHERE cs.class_id=$1 AND s.archived_at IS NULL AND s.is_option AND s.academic_group IN ('General',$2)
			  AND (($4::int IS NOT NULL AND s.id=$4) OR ($4 IS NULL AND $3 IN (s.course_code,s.title)))
			ORDER BY (s.course_code=$3) DESC,s.id LIMIT 1`, classID, group, optional, optionalID).Scan(&subjectID, &optional)
		if errors.Is(err, pgx.ErrNoRows) {
			if details.OptionalSubject != nil || sameEnrollment {
				return ValidationError("optional subject is not offered by the selected class and group")
			}
			optional, optionalID = "", nil
		} else if err != nil {
			return err
		} else {
			optionalID = &subjectID
		}
	}
	if sameEnrollment {
		if details == (models.EnrollmentDetails{}) {
			return nil
		}
		if _, err := tx.Exec(ctx, "UPDATE enrollments SET academic_group=$2,roll_number=$3,optional_subject=$4,optional_subject_id=$5 WHERE id=$1", currentID, group, roll, optional, optionalID); err != nil {
			return err
		}
		return RecordAudit(ctx, tx, actor, "update", "enrollment", currentID)
	}
	var conflicting bool
	err = tx.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM enrollments e WHERE e.student_id=$1 AND e.starts_on>$2::text::date
			AND (e.ends_on IS NULL OR e.ends_on>e.starts_on)
		) OR EXISTS (
			SELECT 1 FROM attendance a JOIN enrollments e ON e.id=a.enrollment_id
			WHERE e.student_id=$1 AND e.class_id<>$3 AND a.date >= $2::text::date
			AND (e.ends_on IS NULL OR e.ends_on > $2::text::date)
		)`, studentID, effective, classID).Scan(&conflicting)
	if err != nil {
		return err
	}
	if conflicting {
		return ValidationError("a later enrollment or recorded attendance conflicts with the effective date")
	}
	if _, err := tx.Exec(ctx, `
		UPDATE enrollments SET ends_on=$2::text::date
		WHERE student_id=$1 AND starts_on<=$2::text::date AND (ends_on IS NULL OR ends_on>$2::text::date)`,
		studentID, effective); err != nil {
		return err
	}
	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO enrollments(class_id,student_id,starts_on,academic_group,roll_number,optional_subject,optional_subject_id)
		VALUES($1,$2,$3::text::date,$4,$5,$6,$7) RETURNING id`,
		classID, studentID, effective, group, roll, optional, optionalID).Scan(&id)
	if err != nil {
		return err
	}
	return RecordAudit(ctx, tx, actor, "enroll", "enrollment", id)
}
