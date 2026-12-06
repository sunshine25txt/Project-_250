package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type ClassRepository struct{ db *pgxpool.Pool }

func NewClassRepository(db *pgxpool.Pool) *ClassRepository { return &ClassRepository{db: db} }

const classSelect = `
	SELECT c.id,c.name,c.section,c.teacher_id,u.name,COALESCE(c.room,''),COALESCE(c.schedule,''),
	       COALESCE(ec.total,0),c.created_at,c.academic_period_id,c.curriculum_level_id,c.archived_at
	FROM classes c LEFT JOIN users u ON u.id=c.teacher_id
	LEFT JOIN (
		SELECT class_id,COUNT(*) AS total FROM enrollments
		WHERE starts_on<=CURRENT_DATE AND (ends_on IS NULL OR ends_on>CURRENT_DATE)
		GROUP BY class_id
	) ec ON c.id=ec.class_id`

func scanClass(row interface{ Scan(...any) error }) (models.Class, error) {
	var c models.Class
	err := row.Scan(&c.ID, &c.Name, &c.Section, &c.TeacherID, &c.TeacherName, &c.Room, &c.Schedule,
		&c.StudentCount, &c.CreatedAt, &c.AcademicPeriodID, &c.CurriculumLevelID, &c.ArchivedAt)
	return c, err
}

func (r *ClassRepository) List(ctx context.Context, role string, viewer int, includeArchived bool) ([]models.Class, error) {
	rows, err := r.db.Query(ctx, classSelect+`
		WHERE (c.archived_at IS NULL OR $3)
		AND ($1='admin' OR ($1='teacher' AND c.teacher_id=$2) OR
			($1='student' AND EXISTS(
				SELECT 1 FROM enrollments e LEFT JOIN academic_periods p ON p.id=c.academic_period_id
				WHERE e.class_id=c.id AND e.student_id=$2 AND e.starts_on<=CURRENT_DATE
				  AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
				  AND (p.id IS NULL OR (p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on))
			)))
		ORDER BY c.academic_period_id DESC NULLS LAST,c.curriculum_level_id,c.name,c.section`, role, viewer, includeArchived && role == models.RoleAdmin)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.Class, error) { return scanClass(row) })
}

func (r *ClassRepository) Get(ctx context.Context, id int, role string, viewer int) (models.Class, error) {
	c, err := scanClass(r.db.QueryRow(ctx, classSelect+`
		WHERE c.id=$1 AND ($2='admin' OR
			($2='teacher' AND c.teacher_id=$3 AND c.archived_at IS NULL) OR
			($2='student' AND EXISTS(SELECT 1 FROM enrollments WHERE class_id=c.id AND student_id=$3 AND starts_on<=CURRENT_DATE)))`,
		id, role, viewer))
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotFound
	}
	return c, err
}

func (r *ClassRepository) Students(ctx context.Context, id int, role string, viewer int) ([]models.UserResponse, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id,u.name,CASE WHEN $2='admin' THEN u.email ELSE '' END,
		       CASE WHEN $2='admin' THEN COALESCE(u.phone,'') ELSE '' END,
		       e.roll_number, c.section, u.role
		FROM enrollments e JOIN users u ON u.id=e.student_id JOIN classes c ON c.id=e.class_id
		WHERE c.id=$1 AND ($2='admin' OR ($2='teacher' AND c.teacher_id=$3 AND c.archived_at IS NULL))
		  AND u.archived_at IS NULL AND e.starts_on<=CURRENT_DATE AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
		ORDER BY u.name,u.id`, id, role, viewer)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.UserResponse, error) {
		var u models.UserResponse
		err := row.Scan(&u.ID, &u.Name, &u.Email, &u.Phone, &u.RollNumber, &u.Section, &u.Role)
		return u, err
	})
}

func validateClassTeacher(ctx context.Context, tx pgx.Tx, teacherID *int) error {
	if teacherID == nil {
		return nil
	}
	var valid bool
	err := tx.QueryRow(ctx, "SELECT role='teacher' AND is_active AND archived_at IS NULL FROM users WHERE id=$1 FOR SHARE", *teacherID).Scan(&valid)
	if errors.Is(err, pgx.ErrNoRows) || err == nil && !valid {
		return ValidationError("select an active faculty member")
	}
	return err
}

func (r *ClassRepository) Save(ctx context.Context, actor, id int, form models.CreateClassRequest) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return 0, err
	}
	if err := validateClassTeacher(ctx, tx, form.TeacherID); err != nil {
		return 0, err
	}
	action := "update"
	if id == 0 {
		action = "create"
		err = tx.QueryRow(ctx, `
			INSERT INTO classes(name,section,teacher_id,room,schedule,academic_period_id,curriculum_level_id)
			SELECT $1,$2,$3,$4,$5,p.id,s.id FROM academic_periods p CROSS JOIN semesters s
			WHERE p.id=$6 AND p.status IN ('planned','active') AND p.ends_on>=CURRENT_DATE AND s.id=$7 AND s.year_no<=5
			RETURNING id`, form.Name, form.Section, form.TeacherID, form.Room, form.Schedule, form.AcademicPeriodID, form.CurriculumLevelID).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, ValidationError("select a curriculum level and an active or planned semester")
		}
	} else {
		// Period and level identify the class cohort and remain stable after creation.
		var updated int
		err = tx.QueryRow(ctx, `
			UPDATE classes SET name=$2,section=$3,teacher_id=$4,room=$5,schedule=$6
			WHERE id=$1 AND archived_at IS NULL
			  AND ($7::int IS NULL OR academic_period_id=$7) AND ($8::int IS NULL OR curriculum_level_id=$8)
			RETURNING id`, id, form.Name, form.Section, form.TeacherID, form.Room, form.Schedule, form.AcademicPeriodID, form.CurriculumLevelID).Scan(&updated)
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, ValidationError("class is unavailable or its semester or curriculum level was changed")
		}
	}
	if err != nil {
		return 0, err
	}
	if err := RecordAudit(ctx, tx, actor, action, "class", id); err != nil {
		return 0, err
	}
	return id, tx.Commit(ctx)
}

func (r *ClassRepository) AssignTeacher(ctx context.Context, actor, id int, teacherID *int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	if err := validateClassTeacher(ctx, tx, teacherID); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, "UPDATE classes SET teacher_id=$2 WHERE id=$1 AND archived_at IS NULL", id, teacherID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	if err := RecordAudit(ctx, tx, actor, "assign_teacher", "class", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *ClassRepository) Archive(ctx context.Context, actor, id int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, "UPDATE classes SET archived_at=NOW() WHERE id=$1 AND archived_at IS NULL", id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	if _, err := tx.Exec(ctx, `UPDATE enrollments SET ends_on=GREATEST(starts_on,CURRENT_DATE+1)
		WHERE class_id=$1 AND (ends_on IS NULL OR ends_on>GREATEST(starts_on,CURRENT_DATE+1))`, id); err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor, "archive", "class", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *ClassRepository) EndEnrollment(ctx context.Context, actor, classID, studentID int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	var enrollmentID int
	err = tx.QueryRow(ctx, `
		UPDATE enrollments SET ends_on=GREATEST(starts_on,CURRENT_DATE+1)
		WHERE student_id=$1 AND class_id=$2 AND ends_on IS NULL RETURNING id`, studentID, classID).Scan(&enrollmentID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor, "end", "enrollment", enrollmentID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *ClassRepository) SetSubjects(ctx context.Context, actor, classID int, subjectIDs []int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	var valid int
	if err := tx.QueryRow(ctx, `
		SELECT (SELECT count(*) FROM curriculum_courses s WHERE s.id=ANY($2::int[]) AND s.archived_at IS NULL
		        AND s.semester_id=c.curriculum_level_id)
		FROM classes c WHERE c.id=$1 AND c.archived_at IS NULL AND c.curriculum_level_id IS NOT NULL
		FOR UPDATE`, classID, subjectIDs).Scan(&valid); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	if valid != len(subjectIDs) {
		return ValidationError("all subjects must be unique and belong to this curriculum level")
	}
	if _, err := tx.Exec(ctx, "DELETE FROM class_subjects WHERE class_id=$1 AND NOT (subject_id=ANY($2::int[]))", classID, subjectIDs); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "INSERT INTO class_subjects(class_id,subject_id) SELECT $1,unnest($2::int[]) ON CONFLICT DO NOTHING", classID, subjectIDs); err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor, "set_subjects", "class", classID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
