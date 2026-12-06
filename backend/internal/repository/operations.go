package repository

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

var (
	ErrOperationNotFound = errors.New("record not found")
	ErrOperationConflict = errors.New("the record changed or an overlapping request already exists")
	ErrInvalidAssignment = errors.New("choose an active teacher and a subject assigned to this class in an open academic period")
	ErrTimetableConflict = errors.New("the class, teacher, or room already has an overlapping timetable entry")
)

type OperationsRepository struct {
	db *pgxpool.Pool
}

func NewOperationsRepository(db *pgxpool.Pool) *OperationsRepository {
	return &OperationsRepository{db: db}
}

const timetableList = `
	SELECT t.id, t.class_id, concat_ws(' · ', c.name, NULLIF(c.section, '')) AS class_name,
		t.subject_id, s.title AS subject_name, t.teacher_id, u.name AS teacher_name,
		t.room, t.weekday, t.start_minute, t.end_minute,
		COALESCE(c.academic_period_id, 0) AS academic_period_id, COALESCE(p.name, '') AS academic_period_name,
		(c.archived_at IS NULL AND p.status IN ('planned','active')) AS editable
	FROM timetable_entries t
	JOIN classes c ON c.id = t.class_id
	JOIN academic_periods p ON p.id = c.academic_period_id
	JOIN curriculum_courses s ON s.id = t.subject_id
	JOIN users u ON u.id = t.teacher_id
	WHERE t.archived_at IS NULL
		AND ($3 = 0 OR c.id = $3)
		AND ($4 = 0 OR p.id = $4)
		AND ($5 = -1 OR t.weekday = $5)
		AND ($6 = 0 OR t.teacher_id = $6)
		AND ($7 = '' OR lower(t.room) = lower($7))
		AND ($4 <> 0 OR c.archived_at IS NULL AND p.status IN ('planned','active'))
		AND ($2 = 'admin'
			OR $2 = 'teacher' AND t.teacher_id = $1
			OR $2 = 'student' AND EXISTS (
				SELECT 1 FROM enrollments e WHERE e.class_id = c.id AND e.student_id = $1
				AND CASE WHEN p.status = 'closed'
					THEN e.starts_on <= p.ends_on AND (e.ends_on IS NULL OR e.ends_on > p.starts_on)
					ELSE e.starts_on <= GREATEST(p.starts_on, $8::date)
					     AND (e.ends_on IS NULL OR e.ends_on > GREATEST(p.starts_on, $8::date))
				END
			))
	ORDER BY ((t.weekday + 1) % 7), t.start_minute, c.name, c.section, t.id
`

func (r *OperationsRepository) Timetable(ctx context.Context, actor *models.JWTClaims, classID, periodID, weekday, teacherID int, room, date string) ([]models.TimetableEntry, error) {
	rows, err := r.db.Query(ctx, timetableList, actor.UserID, actor.Role, classID, periodID, weekday, teacherID, room, date)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.TimetableEntry])
}

func (r *OperationsRepository) TimetableSubjects(ctx context.Context, classID int) ([]models.TimetableSubject, error) {
	rows, err := r.db.Query(ctx, `
		SELECT cs.subject_id AS id, cs.class_id, s.title
		FROM class_subjects cs JOIN curriculum_courses s ON s.id=cs.subject_id
		WHERE ($1=0 OR cs.class_id=$1) AND s.archived_at IS NULL ORDER BY s.title, s.id`, classID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.TimetableSubject])
}

func (r *OperationsRepository) SaveTimetable(ctx context.Context, actorID, id int, entry models.TimetableEntry) (int, error) {
	if id > 0 && entry.ClassID == 0 {
		return 0, ErrInvalidAssignment
	}
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	// Conflict checks cover arbitrary time overlaps across all three shared resources.
	if _, err := tx.Exec(ctx, `LOCK TABLE timetable_entries IN SHARE ROW EXCLUSIVE MODE`); err != nil {
		return 0, err
	}
	action := "create"
	if id > 0 {
		action = "update"
		var classID int
		err := tx.QueryRow(ctx, `
			SELECT t.class_id FROM timetable_entries t
			JOIN classes c ON c.id=t.class_id JOIN academic_periods p ON p.id=c.academic_period_id
			WHERE t.id=$1 AND t.archived_at IS NULL AND c.archived_at IS NULL AND p.status IN ('planned','active')
			FOR SHARE OF c, p`, id).Scan(&classID)
		if errors.Is(err, pgx.ErrNoRows) {
			return 0, ErrOperationNotFound
		}
		if err != nil {
			return 0, err
		}
	}
	var validClass int
	err = tx.QueryRow(ctx, `
		SELECT c.id FROM classes c
		JOIN academic_periods p ON p.id=c.academic_period_id
		JOIN class_subjects cs ON cs.class_id=c.id AND cs.subject_id=$2
		JOIN curriculum_courses s ON s.id=cs.subject_id AND s.archived_at IS NULL
		JOIN users u ON u.id=$3 AND u.role='teacher' AND u.is_active AND u.archived_at IS NULL
		WHERE c.id=$1 AND c.archived_at IS NULL AND p.status IN ('planned','active')
		FOR SHARE OF c, p, cs, s, u`, entry.ClassID, entry.SubjectID, entry.TeacherID).Scan(&validClass)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrInvalidAssignment
	}
	if err != nil {
		return 0, err
	}
	var overlaps bool
	err = tx.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM timetable_entries t
			JOIN classes assigned ON assigned.id=t.class_id
			JOIN academic_periods existing ON existing.id=assigned.academic_period_id
			JOIN classes target ON target.id=$2
			JOIN academic_periods requested ON requested.id=target.academic_period_id
			WHERE t.id<>$1 AND t.archived_at IS NULL AND assigned.archived_at IS NULL
				AND existing.status<>'closed'
				AND existing.starts_on<=requested.ends_on AND existing.ends_on>=requested.starts_on
				AND t.weekday=$3 AND t.start_minute<$5 AND t.end_minute>$4
				AND (t.class_id=$2 OR t.teacher_id=$6 OR lower(t.room)=lower($7))
		)`, id, entry.ClassID, entry.Weekday, entry.StartMinute, entry.EndMinute, entry.TeacherID, entry.Room).Scan(&overlaps)
	if err != nil {
		return 0, err
	}
	if overlaps {
		return 0, ErrTimetableConflict
	}
	args := []any{entry.ClassID, entry.SubjectID, entry.TeacherID, entry.Room, entry.Weekday, entry.StartMinute, entry.EndMinute}
	if id == 0 {
		err = tx.QueryRow(ctx, `
			INSERT INTO timetable_entries(class_id,subject_id,teacher_id,room,weekday,start_minute,end_minute)
			VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, args...).Scan(&id)
	} else {
		args = append(args, id)
		_, err = tx.Exec(ctx, `UPDATE timetable_entries SET class_id=$1, subject_id=$2, teacher_id=$3,
			room=$4, weekday=$5, start_minute=$6, end_minute=$7 WHERE id=$8`, args...)
	}
	if err != nil {
		return 0, err
	}
	if err := RecordAudit(ctx, tx, actorID, action, "timetable", id); err != nil {
		return 0, err
	}
	return id, tx.Commit(ctx)
}

func (r *OperationsRepository) ArchiveTimetable(ctx context.Context, actorID, id int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `LOCK TABLE timetable_entries IN SHARE ROW EXCLUSIVE MODE`); err != nil {
		return err
	}
	var classID int
	err = tx.QueryRow(ctx, `
		SELECT c.id FROM timetable_entries t JOIN classes c ON c.id=t.class_id
		JOIN academic_periods p ON p.id=c.academic_period_id
		WHERE t.id=$1 AND t.archived_at IS NULL AND c.archived_at IS NULL AND p.status IN ('planned','active')
		FOR SHARE OF c,p`, id).Scan(&classID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrOperationNotFound
	}
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE timetable_entries SET archived_at=NOW() WHERE id=$1`, id); err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actorID, "archive", "timetable", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *OperationsRepository) Search(ctx context.Context, actor *models.JWTClaims, term, date string) ([]models.SearchResult, error) {
	rows, err := r.db.Query(ctx, `
		WITH visible_classes AS (
			SELECT c.id, c.name, c.section, c.teacher_id, c.room
			FROM classes c WHERE c.archived_at IS NULL AND (
				$2='admin' OR $2='teacher' AND c.teacher_id=$1
				OR $2='student' AND EXISTS (SELECT 1 FROM enrollments e
					WHERE e.class_id=c.id AND e.student_id=$1 AND e.starts_on<=$4::date
						AND (e.ends_on IS NULL OR e.ends_on>$4::date)))
		),
		records AS (
			SELECT id, 'class'::text AS kind, concat_ws(' · ',name,NULLIF(section,'')) AS label,
				COALESCE(room,'') AS detail FROM visible_classes
			UNION ALL
			SELECT DISTINCT s.id, 'subject', s.title, s.course_code
				FROM curriculum_courses s WHERE s.archived_at IS NULL AND (
					$2='admin' OR EXISTS (SELECT 1 FROM class_subjects cs JOIN visible_classes c
						ON c.id=cs.class_id WHERE cs.subject_id=s.id))
			UNION ALL
			SELECT u.id, u.role, u.name, CASE WHEN $2='admin' OR u.id=$1 THEN u.email ELSE '' END
				FROM users u WHERE u.is_active AND u.archived_at IS NULL AND u.role IN ('student','teacher') AND (
					$2='admin' OR u.id=$1
					OR $2='teacher' AND u.role='student' AND EXISTS (SELECT 1
						FROM enrollments e JOIN visible_classes c ON c.id=e.class_id
						WHERE e.student_id=u.id AND e.starts_on<=$4::date AND (e.ends_on IS NULL OR e.ends_on>$4::date))
					OR $2='student' AND u.role='teacher' AND EXISTS (SELECT 1 FROM visible_classes c WHERE c.teacher_id=u.id))
			UNION ALL
			SELECT a.id, 'announcement', a.title, a.category FROM announcements a
				WHERE `+announcementVisible+`
			UNION ALL
			SELECT x.id, 'exam', x.name, x.class_name FROM exams x WHERE (
				$2='admin' OR $2='teacher' AND EXISTS(SELECT 1 FROM visible_classes c WHERE c.id=x.class_id)
				OR $2='student' AND x.status='published' AND EXISTS(
					SELECT 1 FROM exam_candidates candidate WHERE candidate.exam_id=x.id AND candidate.student_id=$1))
			UNION ALL
			SELECT i.id, 'invoice', i.title, i.status FROM fee_invoices i
				WHERE $2='admin' OR $2='student' AND i.student_id=$1
		)
		SELECT id, kind, label, detail FROM records
		WHERE strpos(lower(label), $3)>0 OR strpos(lower(detail), $3)>0
		ORDER BY (lower(label)=$3) DESC, (strpos(lower(label), $3)=1) DESC, label, kind, id
		LIMIT 30`, actor.UserID, actor.Role, strings.ToLower(term), date)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.SearchResult])
}
