package repository

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"school-management-backend/internal/models"
)

var (
	ErrExamNotFound = errors.New("examination not found")
	ErrExamConflict = errors.New("the examination cannot be changed in its current state")
	ErrExamInput    = errors.New("invalid examination input")
)

type GradeRepository struct {
	db *pgxpool.Pool
}

func NewGradeRepository(db *pgxpool.Pool) *GradeRepository {
	return &GradeRepository{db: db}
}

const examSelect = `
	SELECT x.id, x.class_id, x.class_name, x.academic_period_id, p.name, y.id, y.name,
	       x.name, x.exam_date::text, x.status, x.submitted_at, x.approved_at, x.published_at
	FROM exams x
	JOIN classes c ON c.id = x.class_id
	JOIN academic_periods p ON p.id = x.academic_period_id
	JOIN academic_years y ON y.id = p.academic_year_id`

const examAccess = `
	($1 = 'admin' OR ($1 = 'teacher' AND c.teacher_id = $2)
	 OR ($1 = 'student' AND x.status = 'published' AND EXISTS (
	      SELECT 1 FROM exam_candidates ec WHERE ec.exam_id = x.id AND ec.student_id = $2
	 )))`

func scanExam(row pgx.Row) (models.Exam, error) {
	var exam models.Exam
	err := row.Scan(&exam.ID, &exam.ClassID, &exam.ClassName, &exam.AcademicPeriodID,
		&exam.PeriodName, &exam.AcademicYearID, &exam.AcademicYearName, &exam.Name,
		&exam.Date, &exam.Status, &exam.SubmittedAt, &exam.ApprovedAt, &exam.PublishedAt)
	return exam, err
}

func (r *GradeRepository) ListExams(ctx context.Context, actor *models.JWTClaims, filter models.ExamFilter) ([]models.Exam, error) {
	rows, err := r.db.Query(ctx, examSelect+` WHERE `+examAccess+`
		AND ($3 = 0 OR x.class_id = $3)
		AND ($4 = 0 OR y.id = $4)
		AND ($5 = 0 OR p.id = $5)
		ORDER BY x.exam_date DESC, x.id DESC`, actor.Role, actor.UserID, filter.ClassID,
		filter.AcademicYearID, filter.AcademicPeriodID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.Exam, error) { return scanExam(row) })
}

func (r *GradeRepository) GetExam(ctx context.Context, actor *models.JWTClaims, id int) (models.ExamDetails, error) {
	var details models.ExamDetails
	tx, err := r.db.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return details, err
	}
	defer tx.Rollback(ctx)

	details.Exam, err = scanExam(tx.QueryRow(ctx, examSelect+` WHERE `+examAccess+` AND x.id = $3`,
		actor.Role, actor.UserID, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return details, ErrExamNotFound
	}
	if err != nil {
		return details, err
	}

	rows, err := tx.Query(ctx, `
		SELECT subject_id, subject_name, max_score
		FROM exam_subjects WHERE exam_id = $1 ORDER BY subject_name, subject_id`, id)
	if err != nil {
		return details, err
	}
	details.Subjects, err = pgx.CollectRows(rows, pgx.RowToStructByPos[models.ExamSubject])
	if err != nil {
		return details, err
	}

	var studentID int
	if actor.Role == models.RoleStudent {
		studentID = actor.UserID
	}
	details.Candidates, err = examRoster(ctx, tx, details.Exam, studentID)
	if err != nil {
		return details, err
	}
	rows, err = tx.Query(ctx, `
		SELECT m.subject_id, m.student_id, m.score
		FROM exam_marks m WHERE m.exam_id = $1 AND ($2 = 0 OR m.student_id = $2)
		ORDER BY m.student_id, m.subject_id`, id, studentID)
	if err != nil {
		return details, err
	}
	details.Marks, err = pgx.CollectRows(rows, pgx.RowToStructByPos[models.ExamMark])
	if err != nil {
		return details, err
	}
	return details, tx.Commit(ctx)
}

func examRoster(ctx context.Context, tx pgx.Tx, exam models.Exam, studentID int) ([]models.ExamCandidate, error) {
	query := `
		SELECT student_id, student_name, TRUE
		FROM exam_candidates WHERE exam_id = $1 AND ($2 = 0 OR student_id = $2)
		ORDER BY student_name, student_id`
	args := []any{exam.ID, studentID}
	if exam.Status == "draft" {
		query = `
			WITH roster AS (
				SELECT DISTINCT e.student_id, u.name
				FROM enrollments e JOIN users u ON u.id = e.student_id
				WHERE e.class_id = $1 AND e.starts_on <= $2::text::date AND (e.ends_on IS NULL OR e.ends_on > $2::text::date)
			)
			SELECT student_id, name, TRUE FROM roster
			UNION
			SELECT m.student_id, u.name, FALSE
			FROM exam_marks m JOIN users u ON u.id = m.student_id
			WHERE m.exam_id = $3 AND NOT EXISTS (SELECT 1 FROM roster r WHERE r.student_id = m.student_id)
			ORDER BY 2, 1`
		args = []any{exam.ClassID, exam.Date, exam.ID}
	}
	rows, err := tx.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[models.ExamCandidate])
}

func (r *GradeRepository) CreateExam(ctx context.Context, actorID int, req models.CreateExamRequest) (models.Exam, error) {
	var exam models.Exam
	subjects, err := json.Marshal(req.Subjects)
	if err != nil {
		return exam, err
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return exam, err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return exam, err
	}

	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO exams (class_id, class_name, academic_period_id, name, exam_date, created_by)
		SELECT c.id, CONCAT_WS(' ', c.name, NULLIF(c.section, '')), p.id, $2, $3::text::date, $4
		FROM classes c JOIN academic_periods p ON p.id = c.academic_period_id
		WHERE c.id = $1 AND c.archived_at IS NULL
		  AND $3::text::date BETWEEN p.starts_on AND p.ends_on
		RETURNING id`, req.ClassID, req.Name, req.Date, actorID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return exam, fmt.Errorf("%w: choose an existing class and a date in its academic period", ErrExamInput)
	}
	if isConstraint(err, "exams_class_period_name_key") {
		return exam, fmt.Errorf("%w: this class already has an examination with that name", ErrExamConflict)
	}
	if err != nil {
		return exam, err
	}

	tag, err := tx.Exec(ctx, `
		INSERT INTO exam_subjects (exam_id, subject_id, subject_name, max_score)
		SELECT $1, s.id, s.title, i.max_score
		FROM jsonb_to_recordset($2::jsonb) AS i(subject_id int, max_score numeric)
		JOIN class_subjects cs ON cs.class_id = $3 AND cs.subject_id = i.subject_id
		JOIN curriculum_courses s ON s.id = cs.subject_id AND s.archived_at IS NULL`,
		id, subjects, req.ClassID)
	if err != nil {
		return exam, err
	}
	if tag.RowsAffected() != int64(len(req.Subjects)) {
		return exam, fmt.Errorf("%w: every subject must be assigned to the selected class", ErrExamInput)
	}
	if err = RecordAudit(ctx, tx, actorID, "create", "exam", id); err != nil {
		return exam, err
	}
	exam, err = scanExam(tx.QueryRow(ctx, examSelect+` WHERE x.id = $1`, id))
	if err != nil {
		return exam, err
	}
	return exam, tx.Commit(ctx)
}

func lockExam(ctx context.Context, tx pgx.Tx, actor *models.JWTClaims, id int) (models.Exam, error) {
	exam, err := scanExam(tx.QueryRow(ctx, examSelect+` WHERE `+examAccess+
		` AND x.id = $3 AND ($1 = 'admin' OR c.archived_at IS NULL) FOR UPDATE OF x, c`, actor.Role, actor.UserID, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return exam, ErrExamNotFound
	}
	return exam, err
}

func (r *GradeRepository) SaveMarks(ctx context.Context, actor *models.JWTClaims, examID int, marks []models.ExamMark) error {
	payload, err := json.Marshal(marks)
	if err != nil {
		return err
	}

	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return err
	}
	exam, err := lockExam(ctx, tx, actor, examID)
	if err != nil {
		return err
	}
	if exam.Status != "draft" {
		return ErrExamConflict
	}

	var saved, removed int
	err = tx.QueryRow(ctx, `
		WITH input AS (
			SELECT * FROM jsonb_to_recordset($2::jsonb) AS i(subject_id int, student_id int, score numeric)
		), saved AS (
			INSERT INTO exam_marks (exam_id, subject_id, student_id, score, max_score, recorded_by)
			SELECT $1, s.subject_id, i.student_id, i.score, s.max_score, $3
			FROM input i JOIN exam_subjects s ON s.exam_id = $1 AND s.subject_id = i.subject_id
			WHERE i.score IS NOT NULL AND i.score BETWEEN 0 AND s.max_score
			  AND EXISTS (
				SELECT 1 FROM enrollments e
				WHERE e.class_id = $4 AND e.student_id = i.student_id AND e.starts_on <= $5::text::date
				  AND (e.ends_on IS NULL OR e.ends_on > $5::text::date)
			  )
			ON CONFLICT (exam_id, student_id, subject_id) DO UPDATE
			SET score = EXCLUDED.score, recorded_by = EXCLUDED.recorded_by, updated_at = NOW()
			RETURNING 1
		), removed AS (
			DELETE FROM exam_marks m USING input i
			WHERE i.score IS NULL AND m.exam_id = $1 AND m.subject_id = i.subject_id AND m.student_id = i.student_id
			RETURNING 1
		)
		SELECT (SELECT COUNT(*) FROM saved), (SELECT COUNT(*) FROM removed)`,
		examID, payload, actor.UserID, exam.ClassID, exam.Date).Scan(&saved, &removed)
	if err != nil {
		return err
	}
	var expected int
	for _, mark := range marks {
		if mark.Score != nil {
			expected++
		}
	}
	if saved != expected {
		return fmt.Errorf("%w: check each score, subject, and enrollment on the examination date", ErrExamInput)
	}
	if removed > 0 || saved > 0 {
		if err = RecordAudit(ctx, tx, actor.UserID, "record_marks", "exam", examID); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *GradeRepository) ChangeWorkflow(ctx context.Context, actor *models.JWTClaims, id int, action string) (models.Exam, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return models.Exam{}, err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return models.Exam{}, err
	}
	exam, err := lockExam(ctx, tx, actor, id)
	if err != nil {
		return exam, err
	}

	var query string
	switch {
	case action == "submit" && exam.Status == "draft":
		if err := freezeExamRoster(ctx, tx, exam); err != nil {
			return exam, err
		}
		query = `UPDATE exams SET status = 'submitted', submitted_at = NOW() WHERE id = $1`
	case action == "return" && actor.Role == models.RoleAdmin && (exam.Status == "submitted" || exam.Status == "approved"):
		if _, err = tx.Exec(ctx, `DELETE FROM exam_candidates WHERE exam_id = $1`, id); err != nil {
			return exam, err
		}
		query = `UPDATE exams SET status = 'draft', submitted_at = NULL, approved_at = NULL WHERE id = $1`
	case action == "approve" && actor.Role == models.RoleAdmin && exam.Status == "submitted":
		query = `UPDATE exams SET status = 'approved', approved_at = NOW() WHERE id = $1`
	case action == "publish" && actor.Role == models.RoleAdmin && exam.Status == "approved":
		query = `UPDATE exams SET status = 'published', published_at = NOW() WHERE id = $1`
	default:
		return exam, ErrExamConflict
	}
	if _, err = tx.Exec(ctx, query, id); err != nil {
		return exam, err
	}
	if err = RecordAudit(ctx, tx, actor.UserID, action, "exam", id); err != nil {
		return exam, err
	}
	exam, err = scanExam(tx.QueryRow(ctx, examSelect+` WHERE x.id = $1`, id))
	if err != nil {
		return exam, err
	}
	return exam, tx.Commit(ctx)
}

func freezeExamRoster(ctx context.Context, tx pgx.Tx, exam models.Exam) error {
	var hasOccurred bool
	if err := tx.QueryRow(ctx, `SELECT exam_date <= CURRENT_DATE FROM exams WHERE id = $1`, exam.ID).Scan(&hasOccurred); err != nil {
		return err
	}
	if !hasOccurred {
		return fmt.Errorf("%w: submit marks on or after the examination date", ErrExamInput)
	}

	tag, err := tx.Exec(ctx, `
		INSERT INTO exam_candidates (exam_id, class_id, student_id, enrollment_id, student_name)
		SELECT DISTINCT ON (e.student_id) $1, e.class_id, e.student_id, e.id, u.name
		FROM enrollments e JOIN users u ON u.id = e.student_id
		WHERE e.class_id = $2 AND e.starts_on <= $3::text::date AND (e.ends_on IS NULL OR e.ends_on > $3::text::date)
		ORDER BY e.student_id, e.starts_on DESC, e.id DESC`, exam.ID, exam.ClassID, exam.Date)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("%w: no students were enrolled on the examination date", ErrExamInput)
	}

	var missingSubject, invalidMark bool
	err = tx.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM exam_subjects s WHERE s.exam_id = $1 AND NOT EXISTS (
				SELECT 1 FROM exam_marks m WHERE m.exam_id = s.exam_id AND m.subject_id = s.subject_id
			)
		), EXISTS (
			SELECT 1 FROM exam_marks m WHERE m.exam_id = $1 AND NOT EXISTS (
				SELECT 1 FROM exam_candidates c WHERE c.exam_id = m.exam_id AND c.student_id = m.student_id
			)
		)`, exam.ID).Scan(&missingSubject, &invalidMark)
	if err != nil {
		return err
	}
	if missingSubject {
		return fmt.Errorf("%w: record marks for each examination subject before submitting", ErrExamInput)
	}
	if invalidMark {
		return fmt.Errorf("%w: clear marks for students who were not enrolled on the examination date", ErrExamInput)
	}
	return nil
}

func isConstraint(err error, constraint string) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.ConstraintName == constraint
}
