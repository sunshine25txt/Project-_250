package repository

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
	"school-management-backend/internal/models"
)

type AttendanceRepository struct {
	db *pgxpool.Pool
}

func NewAttendanceRepository(db *pgxpool.Pool) *AttendanceRepository {
	return &AttendanceRepository{db: db}
}

func (r *AttendanceRepository) UpsertBatch(ctx context.Context, classID int, date string, records []models.AttendanceItem) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	query := `
		INSERT INTO attendance (class_id, student_id, date, status, remarks)
		VALUES ($1, $2, $3::date, $4, $5)
		ON CONFLICT (class_id, student_id, date) 
		DO UPDATE SET status = EXCLUDED.status, remarks = EXCLUDED.remarks
	`

	for _, rec := range records {
		_, err := tx.Exec(ctx, query, classID, rec.StudentID, date, rec.Status, rec.Remarks)
		if err != nil {
			return fmt.Errorf("failed to upsert attendance record for student %d: %w", rec.StudentID, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}
	return nil
}

func (r *AttendanceRepository) FindByClassAndDate(ctx context.Context, classID int, date string) ([]models.AttendanceRecord, error) {
	query := `
		SELECT a.id, a.class_id, a.student_id, u.name as student_name, 
		       to_char(a.date, 'YYYY-MM-DD') as date_str, a.status, COALESCE(a.remarks, ''), a.created_at
		FROM attendance a
		JOIN users u ON a.student_id = u.id
		WHERE a.class_id = $1 AND a.date = $2::date
		ORDER BY u.name ASC
	`
	rows, err := r.db.Query(ctx, query, classID, date)
	if err != nil {
		return nil, fmt.Errorf("failed to query attendance: %w", err)
	}
	defer rows.Close()

	var records []models.AttendanceRecord
	for rows.Next() {
		var rec models.AttendanceRecord
		if err := rows.Scan(
			&rec.ID, &rec.ClassID, &rec.StudentID, &rec.StudentName,
			&rec.Date, &rec.Status, &rec.Remarks, &rec.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan attendance: %w", err)
		}
		records = append(records, rec)
	}
	return records, nil
}

func (r *AttendanceRepository) FindByStudent(ctx context.Context, studentID int) ([]models.AttendanceRecord, error) {
	query := `
		SELECT a.id, a.class_id, a.student_id, u.name as student_name, 
		       to_char(a.date, 'YYYY-MM-DD') as date_str, a.status, COALESCE(a.remarks, ''), a.created_at
		FROM attendance a
		JOIN users u ON a.student_id = u.id
		WHERE a.student_id = $1
		ORDER BY a.date DESC
	`
	rows, err := r.db.Query(ctx, query, studentID)
	if err != nil {
		return nil, fmt.Errorf("failed to query student attendance: %w", err)
	}
	defer rows.Close()

	var records []models.AttendanceRecord
	for rows.Next() {
		var rec models.AttendanceRecord
		if err := rows.Scan(
			&rec.ID, &rec.ClassID, &rec.StudentID, &rec.StudentName,
			&rec.Date, &rec.Status, &rec.Remarks, &rec.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan attendance record: %w", err)
		}
		records = append(records, rec)
	}
	return records, nil
}

func (r *AttendanceRepository) GetOverallAttendanceRate(ctx context.Context) (float64, error) {
	query := `
		SELECT 
			CASE 
				WHEN COUNT(*) = 0 THEN 100.0
				ELSE ROUND((COUNT(*) FILTER (WHERE status = 'present')::numeric / COUNT(*)::numeric) * 100, 1)
			END as rate
		FROM attendance
	`
	var rate float64
	err := r.db.QueryRow(ctx, query).Scan(&rate)
	if err != nil {
		return 0, fmt.Errorf("failed to calculate attendance rate: %w", err)
	}
	return rate, nil
}
