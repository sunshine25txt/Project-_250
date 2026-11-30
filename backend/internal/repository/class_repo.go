package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type ClassRepository struct {
	db *pgxpool.Pool
}

func NewClassRepository(db *pgxpool.Pool) *ClassRepository {
	return &ClassRepository{db: db}
}

func (r *ClassRepository) Create(ctx context.Context, c *models.Class) error {
	query := `
		INSERT INTO classes (name, section, teacher_id, room, schedule)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, created_at
	`
	err := r.db.QueryRow(ctx, query, c.Name, c.Section, c.TeacherID, c.Room, c.Schedule).
		Scan(&c.ID, &c.CreatedAt)
	if err != nil {
		return fmt.Errorf("failed to create class: %w", err)
	}
	return nil
}

func (r *ClassRepository) GetByID(ctx context.Context, id int) (*models.Class, error) {
	query := `
		SELECT c.id, c.name, c.section, c.teacher_id, u.name as teacher_name, 
		       COALESCE(c.room, ''), COALESCE(c.schedule, ''),
		       (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) as student_count,
		       c.created_at
		FROM classes c
		LEFT JOIN users u ON c.teacher_id = u.id
		WHERE c.id = $1
	`
	var c models.Class
	err := r.db.QueryRow(ctx, query, id).Scan(
		&c.ID, &c.Name, &c.Section, &c.TeacherID, &c.TeacherName,
		&c.Room, &c.Schedule, &c.StudentCount, &c.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to get class by id: %w", err)
	}
	return &c, nil
}

func (r *ClassRepository) List(ctx context.Context, teacherID *int, studentID *int) ([]models.Class, error) {
	query := `
		SELECT c.id, c.name, c.section, c.teacher_id, u.name as teacher_name, 
		       COALESCE(c.room, ''), COALESCE(c.schedule, ''),
		       (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) as student_count,
		       c.created_at
		FROM classes c
		LEFT JOIN users u ON c.teacher_id = u.id
	`
	var args []interface{}
	whereClauses := ""

	if teacherID != nil {
		whereClauses = " WHERE c.teacher_id = $1"
		args = append(args, *teacherID)
	} else if studentID != nil {
		whereClauses = " WHERE c.id IN (SELECT class_id FROM enrollments WHERE student_id = $1)"
		args = append(args, *studentID)
	}

	query += whereClauses + " ORDER BY c.name ASC, c.section ASC"

	rows, err := r.db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list classes: %w", err)
	}
	defer rows.Close()

	var classes []models.Class
	for rows.Next() {
		var c models.Class
		if err := rows.Scan(
			&c.ID, &c.Name, &c.Section, &c.TeacherID, &c.TeacherName,
			&c.Room, &c.Schedule, &c.StudentCount, &c.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan class: %w", err)
		}
		classes = append(classes, c)
	}
	return classes, nil
}

func (r *ClassRepository) Delete(ctx context.Context, id int) error {
	query := `DELETE FROM classes WHERE id = $1`
	tag, err := r.db.Exec(ctx, query, id)
	if err != nil {
		return fmt.Errorf("failed to delete class: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return errors.New("class not found")
	}
	return nil
}

func (r *ClassRepository) Count(ctx context.Context) (int, error) {
	var count int
	err := r.db.QueryRow(ctx, `SELECT COUNT(*) FROM classes`).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to count classes: %w", err)
	}
	return count, nil
}

func (r *ClassRepository) EnrollStudent(ctx context.Context, classID, studentID int) error {
	query := `
		INSERT INTO enrollments (class_id, student_id)
		VALUES ($1, $2)
		ON CONFLICT (class_id, student_id) DO NOTHING
	`
	_, err := r.db.Exec(ctx, query, classID, studentID)
	if err != nil {
		return fmt.Errorf("failed to enroll student: %w", err)
	}
	return nil
}

func (r *ClassRepository) RemoveStudent(ctx context.Context, classID, studentID int) error {
	query := `DELETE FROM enrollments WHERE class_id = $1 AND student_id = $2`
	_, err := r.db.Exec(ctx, query, classID, studentID)
	if err != nil {
		return fmt.Errorf("failed to remove student from class: %w", err)
	}
	return nil
}

func (r *ClassRepository) GetEnrolledStudents(ctx context.Context, classID int) ([]models.UserResponse, error) {
	query := `
		SELECT u.id, u.name, u.email, u.role, COALESCE(u.phone, ''), u.created_at
		FROM users u
		JOIN enrollments e ON u.id = e.student_id
		WHERE e.class_id = $1
		ORDER BY u.name ASC
	`
	rows, err := r.db.Query(ctx, query, classID)
	if err != nil {
		return nil, fmt.Errorf("failed to get enrolled students: %w", err)
	}
	defer rows.Close()

	var students []models.UserResponse
	for rows.Next() {
		var s models.UserResponse
		if err := rows.Scan(&s.ID, &s.Name, &s.Email, &s.Role, &s.Phone, &s.CreatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan student: %w", err)
		}
		students = append(students, s)
	}
	return students, nil
}
