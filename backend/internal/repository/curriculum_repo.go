package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type CurriculumRepository struct{ db *pgxpool.Pool }

func NewCurriculumRepository(db *pgxpool.Pool) *CurriculumRepository {
	return &CurriculumRepository{db: db}
}

func (r *CurriculumRepository) ListSemesters(ctx context.Context) ([]models.Semester, error) {
	rows, err := r.db.Query(ctx, "SELECT id,year_no,term_no,name FROM semesters WHERE year_no<=5 ORDER BY year_no,term_no")
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.Semester, error) {
		var s models.Semester
		err := row.Scan(&s.ID, &s.Year, &s.Term, &s.Name)
		return s, err
	})
}

func (r *CurriculumRepository) StudentSemester(ctx context.Context, student int) (*models.Semester, error) {
	var s models.Semester
	err := r.db.QueryRow(ctx, `
		SELECT s.id,s.year_no,s.term_no,s.name FROM semesters s WHERE s.id=COALESCE(
			(SELECT c.curriculum_level_id FROM enrollments e JOIN classes c ON c.id=e.class_id
			 LEFT JOIN academic_periods p ON p.id=c.academic_period_id
			 WHERE e.student_id=$1 AND c.archived_at IS NULL AND e.starts_on<=CURRENT_DATE
			   AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
			   AND (p.id IS NULL OR p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on)
			 ORDER BY e.starts_on DESC,e.id DESC LIMIT 1),
			(SELECT semester_id FROM student_semesters WHERE student_id=$1))`, student).Scan(&s.ID, &s.Year, &s.Term, &s.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &s, err
}

func (r *CurriculumRepository) ResolveClass(ctx context.Context, level int, section string) (int, error) {
	rows, err := r.db.Query(ctx, `SELECT c.id FROM classes c JOIN academic_periods p ON p.id=c.academic_period_id
		WHERE c.curriculum_level_id=$1 AND ($2='' OR lower(c.section)=lower($2))
		AND c.archived_at IS NULL AND p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on LIMIT 2`, level, section)
	if err != nil {
		return 0, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return 0, err
	}
	if len(ids) != 1 {
		return 0, ValidationError("select a specific class and section in the active semester")
	}
	return ids[0], nil
}

const courseColumns = `s.id,s.semester_id,s.course_code,s.title,s.theory_hours,s.lab_hours,s.credits,s.prerequisite,s.is_option,s.academic_group`

func (r *CurriculumRepository) ListCourses(ctx context.Context, level, class, student int) ([]models.CurriculumCourse, error) {
	rows, err := r.db.Query(ctx, `
		WITH current_enrollments AS (
			SELECT e.class_id,c.curriculum_level_id,e.academic_group,e.optional_subject,e.optional_subject_id
			FROM enrollments e JOIN classes c ON c.id=e.class_id
			LEFT JOIN academic_periods p ON p.id=c.academic_period_id
			WHERE e.student_id=$3 AND c.archived_at IS NULL AND e.starts_on<=CURRENT_DATE
			  AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE)
			  AND (p.id IS NULL OR p.status='active' AND CURRENT_DATE BETWEEN p.starts_on AND p.ends_on)
		)
		SELECT `+courseColumns+` FROM curriculum_courses s
		WHERE s.archived_at IS NULL AND ($1=0 OR s.semester_id=$1)
			AND ($2=0 OR EXISTS(SELECT 1 FROM class_subjects cs WHERE cs.class_id=$2 AND cs.subject_id=s.id))
			AND ($3=0 OR EXISTS (
				SELECT 1 FROM current_enrollments e JOIN class_subjects cs ON cs.class_id=e.class_id
				WHERE cs.subject_id=s.id AND s.academic_group IN ('General',e.academic_group)
				  AND (NOT s.is_option OR s.id=e.optional_subject_id OR
				       (e.optional_subject_id IS NULL AND e.optional_subject IN (s.course_code,s.title)))
			) OR (NOT EXISTS(SELECT 1 FROM current_enrollments) AND EXISTS (
				SELECT 1 FROM student_semesters ss WHERE ss.student_id=$3 AND ss.semester_id=s.semester_id
				  AND s.academic_group IN ('General',ss.academic_group)
				  AND (NOT s.is_option OR ss.optional_subject IN (s.course_code,s.title))
			)))
		ORDER BY s.semester_id,s.title,s.id`, level, class, student)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[models.CurriculumCourse])
}

func (r *CurriculumRepository) SaveCourse(ctx context.Context, actor, id int, req models.SaveCurriculumCourseRequest) (models.CurriculumCourse, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return models.CurriculumCourse{}, err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return models.CurriculumCourse{}, err
	}
	var c models.CurriculumCourse
	action := "update"
	if id == 0 {
		action = "create"
		err = tx.QueryRow(ctx, `
			INSERT INTO curriculum_courses AS s(semester_id,course_code,title,theory_hours,lab_hours,credits,prerequisite,is_option,academic_group)
			SELECT id,$2,$3,$4,$5,$6,$7,$8,$9 FROM semesters WHERE id=$1 AND year_no<=5
			RETURNING `+courseColumns, req.SemesterID, req.Code, req.Title, req.TheoryHours, req.LabHours, req.Credits, req.Prerequisite, req.IsOption, req.AcademicGroup).
			Scan(&c.ID, &c.SemesterID, &c.Code, &c.Title, &c.TheoryHours, &c.LabHours, &c.Credits, &c.Prerequisite, &c.IsOption, &c.AcademicGroup)
	} else {
		err = tx.QueryRow(ctx, `
			UPDATE curriculum_courses AS s SET title=$3,theory_hours=$4,lab_hours=$5,credits=$6,prerequisite=$7,is_option=$8,academic_group=$9,course_code=$2
			WHERE id=$10 AND semester_id=$1 AND archived_at IS NULL
			RETURNING `+courseColumns, req.SemesterID, req.Code, req.Title, req.TheoryHours, req.LabHours, req.Credits, req.Prerequisite, req.IsOption, req.AcademicGroup, id).
			Scan(&c.ID, &c.SemesterID, &c.Code, &c.Title, &c.TheoryHours, &c.LabHours, &c.Credits, &c.Prerequisite, &c.IsOption, &c.AcademicGroup)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ValidationError("course or curriculum level is unavailable")
	}
	if err != nil {
		return c, err
	}
	if err := RecordAudit(ctx, tx, actor, action, "subject", c.ID); err != nil {
		return c, err
	}
	return c, tx.Commit(ctx)
}

func (r *CurriculumRepository) DeleteCourse(ctx context.Context, actor, id int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	tag, err := tx.Exec(ctx, "UPDATE curriculum_courses SET archived_at=NOW() WHERE id=$1 AND archived_at IS NULL", id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	if err := RecordAudit(ctx, tx, actor, "archive", "subject", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
