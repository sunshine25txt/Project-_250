package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type GradeRepository struct {
	db *pgxpool.Pool
}

func NewGradeRepository(db *pgxpool.Pool) *GradeRepository {
	return &GradeRepository{db: db}
}

func (r *GradeRepository) Create(ctx context.Context, g *models.Grade) error {
	query := `
		INSERT INTO grades (class_id, student_id, assignment_name, score, max_score)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, graded_at
	`
	err := r.db.QueryRow(ctx, query, g.ClassID, g.StudentID, g.AssignmentName, g.Score, g.MaxScore).
		Scan(&g.ID, &g.GradedAt)
	if err != nil {
		return fmt.Errorf("failed to insert grade: %w", err)
	}
	return nil
}

func (r *GradeRepository) FindByClass(ctx context.Context, classID int) ([]models.Grade, error) {
	query := `
		SELECT g.id, g.class_id, c.name as class_name, g.student_id, u.name as student_name,
		       g.assignment_name, g.score, g.max_score, g.graded_at
		FROM grades g
		JOIN classes c ON g.class_id = c.id
		JOIN users u ON g.student_id = u.id
		WHERE g.class_id = $1
		ORDER BY g.graded_at DESC
	`
	rows, err := r.db.Query(ctx, query, classID)
	if err != nil {
		return nil, fmt.Errorf("failed to query grades by class: %w", err)
	}
	defer rows.Close()

	var grades []models.Grade
	for rows.Next() {
		var g models.Grade
		if err := rows.Scan(
			&g.ID, &g.ClassID, &g.ClassName, &g.StudentID, &g.StudentName,
			&g.AssignmentName, &g.Score, &g.MaxScore, &g.GradedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan grade: %w", err)
		}
		grades = append(grades, g)
	}
	return grades, nil
}

func (r *GradeRepository) FindByStudent(ctx context.Context, studentID int) ([]models.Grade, error) {
	query := `
		SELECT g.id, g.class_id, c.name as class_name, g.student_id, u.name as student_name,
		       g.assignment_name, g.score, g.max_score, g.graded_at
		FROM grades g
		JOIN classes c ON g.class_id = c.id
		JOIN users u ON g.student_id = u.id
		WHERE g.student_id = $1
		ORDER BY g.graded_at DESC
	`
	rows, err := r.db.Query(ctx, query, studentID)
	if err != nil {
		return nil, fmt.Errorf("failed to query grades by student: %w", err)
	}
	defer rows.Close()

	var grades []models.Grade
	for rows.Next() {
		var g models.Grade
		if err := rows.Scan(
			&g.ID, &g.ClassID, &g.ClassName, &g.StudentID, &g.StudentName,
			&g.AssignmentName, &g.Score, &g.MaxScore, &g.GradedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan grade: %w", err)
		}
		grades = append(grades, g)
	}
	return grades, nil
}

func (r *GradeRepository) Delete(ctx context.Context, id int) error {
	query := `DELETE FROM grades WHERE id = $1`
	tag, err := r.db.Exec(ctx, query, id)
	if err != nil {
		return fmt.Errorf("failed to delete grade: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return errors.New("grade not found")
	}
	return nil
}

func (r *GradeRepository) GetRecentGrades(ctx context.Context, limit int) ([]models.Grade, error) {
	query := `
		SELECT g.id, g.class_id, c.name as class_name, g.student_id, u.name as student_name,
		       g.assignment_name, g.score, g.max_score, g.graded_at
		FROM grades g
		JOIN classes c ON g.class_id = c.id
		JOIN users u ON g.student_id = u.id
		ORDER BY g.graded_at DESC
		LIMIT $1
	`
	rows, err := r.db.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to query recent grades: %w", err)
	}
	defer rows.Close()

	var grades []models.Grade
	for rows.Next() {
		var g models.Grade
		if err := rows.Scan(
			&g.ID, &g.ClassID, &g.ClassName, &g.StudentID, &g.StudentName,
			&g.AssignmentName, &g.Score, &g.MaxScore, &g.GradedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan recent grade: %w", err)
		}
		grades = append(grades, g)
	}
	return grades, nil
}
