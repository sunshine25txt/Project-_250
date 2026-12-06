package repository

import (
	"context"

	"github.com/jackc/pgx/v5"

	"school-management-backend/internal/models"
)

// Use separate ID ranges for results from the two tables in the combined grade list.
const examResultsQuery = `
	WITH results AS (
		SELECT -m.id AS id, x.class_id, x.class_name, m.student_id, ec.student_name,
		       x.name AS assignment_name, m.score, m.max_score, x.published_at AS graded_at,
		       x.id AS exam_id, x.name AS exam_name, s.subject_id, s.subject_name,
		       p.id AS period_id, p.name AS period_name, y.id AS year_id, y.name AS year_name,
		       c.teacher_id
		FROM exam_marks m
		JOIN exams x ON x.id = m.exam_id AND x.status = 'published'
		JOIN exam_candidates ec ON ec.exam_id = m.exam_id AND ec.student_id = m.student_id
		JOIN exam_subjects s ON s.exam_id = m.exam_id AND s.subject_id = m.subject_id
		JOIN classes c ON c.id = x.class_id
		JOIN academic_periods p ON p.id = x.academic_period_id
		JOIN academic_years y ON y.id = p.academic_year_id
		WHERE NOT $8 AND ($3 = 0 OR x.class_id = $3) AND ($4 = 0 OR m.student_id = $4)
		  AND ($5 = 0 OR y.id = $5) AND ($6 = 0 OR p.id = $6) AND ($7 = 0 OR x.id = $7)
		UNION ALL
		SELECT g.id, g.class_id, c.name, g.student_id, u.name, g.assignment_name,
		       g.score, g.max_score, COALESCE(g.graded_at, u.created_at, 'epoch'::timestamptz),
		       0, '', 0, '', 0, '', 0, '', c.teacher_id
		FROM grades g
		JOIN classes c ON c.id = g.class_id
		JOIN users u ON u.id = g.student_id
		WHERE $5 = 0 AND $6 = 0 AND $7 = 0 AND ($3 = 0 OR g.class_id = $3)
		  AND ($4 = 0 OR g.student_id = $4)
	)
	SELECT id, class_id, class_name, student_id, student_name, assignment_name, score, max_score, graded_at,
	       exam_id, exam_name, subject_id, subject_name, period_id, period_name, year_id, year_name
	FROM results
	WHERE $1 = 'admin' OR ($1 = 'teacher' AND teacher_id = $2) OR ($1 = 'student' AND student_id = $2)
	ORDER BY graded_at DESC, id DESC`

func (r *GradeRepository) ListResults(ctx context.Context, actor *models.JWTClaims, filter models.ExamFilter) ([]models.ExamResult, error) {
	if actor.Role == models.RoleStudent {
		filter.StudentID = actor.UserID
	}
	rows, err := r.db.Query(ctx, examResultsQuery, actor.Role, actor.UserID,
		filter.ClassID, filter.StudentID, filter.AcademicYearID, filter.AcademicPeriodID, filter.ExamID, filter.LegacyOnly)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.ExamResult, error) {
		var result models.ExamResult
		err := row.Scan(&result.ID, &result.ClassID, &result.ClassName, &result.StudentID, &result.StudentName,
			&result.AssignmentName, &result.Score, &result.MaxScore, &result.GradedAt, &result.ExamID, &result.ExamName,
			&result.SubjectID, &result.SubjectName, &result.AcademicPeriodID, &result.PeriodName,
			&result.AcademicYearID, &result.AcademicYearName)
		return result, err
	})
}
