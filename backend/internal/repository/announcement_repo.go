package repository

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type AnnouncementRepository struct {
	db *pgxpool.Pool
}

func NewAnnouncementRepository(db *pgxpool.Pool) *AnnouncementRepository {
	return &AnnouncementRepository{db: db}
}

const announcementClassName = `c.name || COALESCE(' · ' || NULLIF(c.section,''), '')`

// The class picker and write queries use the same teaching assignments.
const announcementClassTargets = `
	FROM current_announcement_classes c
	WHERE $2='admin' OR ($2='teacher' AND (c.teacher_id=$1 OR EXISTS (
		SELECT 1 FROM timetable_entries t WHERE t.class_id=c.id AND t.teacher_id=$1 AND t.archived_at IS NULL)))`

const announcementEditable = `($2='admin' OR ($2='teacher' AND a.author_id=$1 AND
	(a.audience='teacher' OR a.class_id IN (SELECT c.id ` + announcementClassTargets + `))))`

// All announcement reads, including search and read receipts, apply this scope.
const announcementVisible = `a.archived_at IS NULL AND (a.audience IN ('all',$2) OR ` + announcementEditable + `
	OR ($2='student' AND a.audience='class' AND EXISTS (
		SELECT 1 FROM enrollments e JOIN current_announcement_classes c ON c.id=e.class_id
		WHERE e.class_id=a.class_id AND e.student_id=$1 AND e.starts_on<=CURRENT_DATE
			AND (e.ends_on IS NULL OR e.ends_on>CURRENT_DATE))))`

func (r *AnnouncementRepository) Classes(ctx context.Context, actor *models.JWTClaims) ([]models.AnnouncementClass, error) {
	rows, err := r.db.Query(ctx, `SELECT c.id, `+announcementClassName+` AS name `+announcementClassTargets+`
		ORDER BY c.name,c.section,c.id`, actor.UserID, actor.Role)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.AnnouncementClass])
}

func (r *AnnouncementRepository) List(ctx context.Context, actor *models.JWTClaims, limit, offset, id int) ([]models.AnnouncementItem, error) {
	rows, err := r.db.Query(ctx, `
		SELECT a.id, a.title, a.content, a.category, a.audience, a.class_id, `+announcementClassName+` AS class_name,
			a.author_id, u.name AS author_name, a.created_at,
			COALESCE(i.read_at >= a.updated_at, false) AS read
		FROM announcements a LEFT JOIN users u ON u.id=a.author_id
		LEFT JOIN classes c ON c.id=a.class_id
		LEFT JOIN announcement_reads i ON i.announcement_id=a.id AND i.user_id=$1
		WHERE `+announcementVisible+`
		  AND ($5=0 OR a.id=$5)
		ORDER BY a.created_at DESC, a.id DESC LIMIT $3 OFFSET $4`, actor.UserID, actor.Role, limit, offset, id)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[models.AnnouncementItem])
}

func (r *AnnouncementRepository) Unread(ctx context.Context, actor *models.JWTClaims) (int, error) {
	var count int
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM announcements a
		LEFT JOIN announcement_reads i ON i.announcement_id=a.id AND i.user_id=$1
		WHERE `+announcementVisible+`
			AND (i.read_at IS NULL OR i.read_at<a.updated_at)`, actor.UserID, actor.Role).Scan(&count)
	return count, err
}

func (r *AnnouncementRepository) MarkRead(ctx context.Context, actor *models.JWTClaims, id int) error {
	tag, err := r.db.Exec(ctx, `
		INSERT INTO announcement_reads(announcement_id,user_id,read_at)
		SELECT a.id, $1, clock_timestamp() FROM announcements a
		WHERE `+announcementVisible+` AND ($3=0 OR a.id=$3)
		ON CONFLICT (announcement_id,user_id) DO UPDATE SET read_at=GREATEST(announcement_reads.read_at, EXCLUDED.read_at)`,
		actor.UserID, actor.Role, id)
	if err == nil && id != 0 && tag.RowsAffected() == 0 {
		return ErrOperationNotFound
	}
	return err
}

func (r *AnnouncementRepository) Save(ctx context.Context, actor *models.JWTClaims, id int, item *models.AnnouncementItem) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	const validTarget = `($7::int IS NULL OR $7 IN (SELECT c.id ` + announcementClassTargets + `))`
	const returning = ` RETURNING a.id, a.created_at, a.author_id,
		(SELECT ` + announcementClassName + ` FROM classes c WHERE c.id=a.class_id)`
	args := []any{actor.UserID, actor.Role, item.Title, item.Content, item.Category, item.Audience, item.ClassID}
	action := "create"
	query := `INSERT INTO announcements AS a (author_id,title,content,category,audience,class_id)
		SELECT $1,$3,$4,$5,$6,$7 WHERE ` + validTarget
	if id != 0 {
		action = "update"
		args = append(args, id)
		query = `UPDATE announcements AS a SET title=$3,content=$4,category=$5,audience=$6,class_id=$7,updated_at=clock_timestamp()
			WHERE a.id=$8 AND a.archived_at IS NULL AND ` + announcementEditable + ` AND ` + validTarget
	}
	err = tx.QueryRow(ctx, query+returning, args...).Scan(&item.ID, &item.CreatedAt, &item.AuthorID, &item.ClassName)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrOperationNotFound
	}
	if err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor.UserID, action, "announcement", item.ID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *AnnouncementRepository) Archive(ctx context.Context, actor *models.JWTClaims, id int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var archivedAt time.Time
	err = tx.QueryRow(ctx, `UPDATE announcements AS a SET archived_at=NOW()
		WHERE a.id=$3 AND a.archived_at IS NULL AND `+announcementEditable+`
		RETURNING archived_at`, actor.UserID, actor.Role, id).Scan(&archivedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrOperationNotFound
	}
	if err != nil {
		return err
	}
	if err := RecordAudit(ctx, tx, actor.UserID, "archive", "announcement", id); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
