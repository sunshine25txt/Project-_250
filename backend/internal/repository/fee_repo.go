package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"school-management-backend/internal/models"
)

var (
	ErrFeeNotFound = errors.New("fee invoice or schedule not found")
	ErrFeeInput    = errors.New("invalid fee information")
	ErrFeeConflict = errors.New("the fee request conflicts with an existing invoice or payment")
)

type FeeRepository struct{ db *pgxpool.Pool }

func NewFeeRepository(db *pgxpool.Pool) *FeeRepository { return &FeeRepository{db: db} }

const feeSelect = `
	SELECT f.id, f.student_id, u.name, u.email, f.title, f.description,
	       f.amount, COALESCE(f.due_date::text, ''), f.status, f.payment_reference,
	       f.payment_submitted_at, f.created_at, COALESCE(f.semester_id, 0), COALESCE(s.name, ''),
	       COALESCE(f.academic_period_id, 0), COALESCE(y.name, ''), COALESCE(p.name, ''),
	       COALESCE(f.fee_schedule_id, 0), COALESCE(payments.history, '[]'::jsonb)
	FROM fee_invoices f
	JOIN users u ON u.id = f.student_id
	LEFT JOIN semesters s ON s.id = f.semester_id
	LEFT JOIN academic_periods p ON p.id = f.academic_period_id
	LEFT JOIN academic_years y ON y.id = p.academic_year_id
	LEFT JOIN LATERAL (
		SELECT jsonb_agg(jsonb_build_object(
			'id', a.id, 'reference', a.reference, 'amount', a.amount, 'status', a.status,
			'submitted_at', a.submitted_at, 'reviewed_at', a.reviewed_at, 'review_note', a.review_note
		) ORDER BY a.submitted_at DESC, a.id DESC) AS history
		FROM fee_payment_submissions a WHERE a.invoice_id = f.id
	) payments ON TRUE`

func scanFee(row pgx.Row) (models.FeeDetails, error) {
	var f models.FeeDetails
	err := row.Scan(&f.ID, &f.StudentID, &f.StudentName, &f.StudentEmail, &f.Title, &f.Description,
		&f.Amount, &f.DueDate, &f.Status, &f.PaymentReference, &f.PaymentSubmittedAt, &f.CreatedAt,
		&f.SemesterID, &f.SemesterName, &f.AcademicPeriodID, &f.AcademicYearName, &f.PeriodName,
		&f.FeeScheduleID, &f.Payments)
	return f, err
}

func (r *FeeRepository) List(ctx context.Context, studentID, periodID int) ([]models.FeeDetails, error) {
	rows, err := r.db.Query(ctx, feeSelect+`
		WHERE ($1 = 0 OR f.student_id = $1) AND ($2 = 0 OR f.academic_period_id = $2)
		ORDER BY f.created_at DESC, f.id DESC`, studentID, periodID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (models.FeeDetails, error) { return scanFee(row) })
}

func (r *FeeRepository) Create(ctx context.Context, actorID int, req models.IssueFeeRequest) (models.FeeDetails, error) {
	var item models.FeeDetails
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return item, err
	}
	defer tx.Rollback(ctx)

	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO fee_invoices (student_id, title, description, amount, due_date, semester_id, academic_period_id)
		SELECT u.id, $2, $3, $4, NULLIF($5, '')::date, NULLIF($6, 0), NULLIF($7, 0)
		FROM users u
		WHERE u.id = $1 AND u.role = 'student' AND u.archived_at IS NULL
		  AND ($6 = 0 OR EXISTS (
			SELECT 1 FROM student_semesters ss WHERE ss.student_id = u.id AND ss.semester_id = $6
		  ))
		  AND ($7 = 0 OR EXISTS (
			SELECT 1 FROM enrollments e JOIN classes c ON c.id = e.class_id
			WHERE e.student_id = u.id AND c.academic_period_id = $7
		  ))
		RETURNING id`, req.StudentID, req.Title, req.Description, req.Amount, req.DueDate,
		req.SemesterID, req.AcademicPeriodID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return item, fmt.Errorf("%w: choose a student enrolled in the selected academic period", ErrFeeInput)
	}
	if isConstraint(err, "fee_invoices_student_period_title_key") {
		return item, fmt.Errorf("%w: an invoice with this title already exists for the student in this period", ErrFeeConflict)
	}
	if err != nil {
		return item, err
	}
	if err = RecordAudit(ctx, tx, actorID, "create", "fee_invoice", id); err != nil {
		return item, err
	}
	item, err = scanFee(tx.QueryRow(ctx, feeSelect+` WHERE f.id = $1`, id))
	if err != nil {
		return item, err
	}
	return item, tx.Commit(ctx)
}

func (r *FeeRepository) SubmitPayment(ctx context.Context, invoiceID, studentID int, reference string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var status string
	err = tx.QueryRow(ctx, `
		SELECT status FROM fee_invoices WHERE id = $1 AND student_id = $2 FOR UPDATE`, invoiceID, studentID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrFeeNotFound
	}
	if err != nil {
		return err
	}
	if status != "due" {
		return fmt.Errorf("%w: this invoice already has a payment", ErrFeeConflict)
	}

	var paymentID int
	err = tx.QueryRow(ctx, `
		INSERT INTO fee_payment_submissions (invoice_id, reference, amount, status)
		SELECT f.id, $2::text, f.amount, 'pending' FROM fee_invoices f
		WHERE f.id = $1 AND NOT EXISTS (
			SELECT 1 FROM fee_payment_submissions a
			WHERE a.status IN ('pending', 'verified') AND LOWER(BTRIM(a.reference)) = LOWER(BTRIM($2::text))
		)
		RETURNING id`, invoiceID, reference).Scan(&paymentID)
	if errors.Is(err, pgx.ErrNoRows) || isConstraint(err, "fee_payment_submissions_open_reference_key") {
		return fmt.Errorf("%w: this transfer reference has already been submitted", ErrFeeConflict)
	}
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `
		UPDATE fee_invoices SET status = 'verification_pending', payment_reference = $2, payment_submitted_at = NOW()
		WHERE id = $1`, invoiceID, reference); err != nil {
		return err
	}
	if err = RecordAudit(ctx, tx, studentID, "submit", "fee_payment", paymentID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *FeeRepository) Verify(ctx context.Context, invoiceID, adminID int, req models.ReviewFeeRequest) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var status string
	err = tx.QueryRow(ctx, `SELECT status FROM fee_invoices WHERE id = $1 FOR UPDATE`, invoiceID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrFeeNotFound
	}
	if err != nil {
		return err
	}
	if status != "verification_pending" {
		return fmt.Errorf("%w: this invoice has no pending submission", ErrFeeConflict)
	}

	reply := "rejected"
	if req.Status == "paid" {
		reply = "verified"
	}
	tag, err := tx.Exec(ctx, `
		UPDATE fee_payment_submissions
		SET status = $3, reviewed_at = NOW(), reviewed_by = $4, review_note = $5
		WHERE invoice_id = $1 AND id = $2 AND status = 'pending'`, invoiceID, req.PaymentID, reply, adminID, req.Note)
	if err != nil {
		return err
	}
	if tag.RowsAffected() != 1 {
		return fmt.Errorf("%w: the payment submission changed; reload the invoice before reviewing", ErrFeeConflict)
	}

	if _, err = tx.Exec(ctx, `
		UPDATE fee_invoices SET status = $2::text,
			payment_reference = CASE WHEN $2::text = 'paid' THEN payment_reference ELSE '' END,
			payment_submitted_at = CASE WHEN $2::text = 'paid' THEN payment_submitted_at END,
			verified_by = CASE WHEN $2::text = 'paid' THEN $3::int END,
			verified_at = CASE WHEN $2::text = 'paid' THEN NOW() END
		WHERE id = $1`, invoiceID, req.Status, adminID); err != nil {
		return err
	}
	if err = RecordAudit(ctx, tx, adminID, reply, "fee_payment", req.PaymentID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

const feeScheduleSelect = `
	SELECT s.id, s.academic_period_id, COALESCE(s.class_id, 0), COALESCE(c.name, ''),
	       y.name, p.name, s.title, s.description, s.amount, s.enrollment_date::text, s.due_date::text,
	       (SELECT COUNT(*) FROM fee_invoices f WHERE f.fee_schedule_id = s.id)
	FROM fee_schedules s
	JOIN academic_periods p ON p.id = s.academic_period_id
	JOIN academic_years y ON y.id = p.academic_year_id
	LEFT JOIN classes c ON c.id = s.class_id`

func (r *FeeRepository) ListSchedules(ctx context.Context, periodID int) ([]models.FeeSchedule, error) {
	rows, err := r.db.Query(ctx, feeScheduleSelect+`
		WHERE ($1 = 0 OR s.academic_period_id = $1)
		ORDER BY s.due_date DESC, s.id DESC`, periodID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[models.FeeSchedule])
}

func (r *FeeRepository) CreateSchedule(ctx context.Context, actorID int, schedule models.FeeSchedule) (models.FeeSchedule, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return models.FeeSchedule{}, err
	}
	defer tx.Rollback(ctx)

	var id int
	err = tx.QueryRow(ctx, `
		INSERT INTO fee_schedules (academic_period_id, class_id, title, description, amount, enrollment_date, due_date, created_by)
		SELECT p.id, NULLIF($2, 0), $3, $4, $5, $6::text::date, $7::text::date, $8
		FROM academic_periods p
		WHERE p.id = $1 AND $6::text::date BETWEEN p.starts_on AND p.ends_on
		  AND ($2 = 0 OR EXISTS (SELECT 1 FROM classes c WHERE c.id = $2 AND c.academic_period_id = p.id))
		RETURNING id`, schedule.AcademicPeriodID, schedule.ClassID, schedule.Title, schedule.Description,
		schedule.Amount, schedule.EnrollmentDate, schedule.DueDate, actorID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return models.FeeSchedule{}, fmt.Errorf("%w: select a class and enrollment date belonging to the academic period", ErrFeeInput)
	}
	if isConstraint(err, "fee_schedules_period_class_title_key") {
		return models.FeeSchedule{}, fmt.Errorf("%w: this fee schedule already exists", ErrFeeConflict)
	}
	if err != nil {
		return models.FeeSchedule{}, err
	}
	if err = RecordAudit(ctx, tx, actorID, "create", "fee_schedule", id); err != nil {
		return models.FeeSchedule{}, err
	}
	rows, err := tx.Query(ctx, feeScheduleSelect+` WHERE s.id = $1`, id)
	if err != nil {
		return models.FeeSchedule{}, err
	}
	created, err := pgx.CollectOneRow(rows, pgx.RowToStructByPos[models.FeeSchedule])
	if err != nil {
		return created, err
	}
	return created, tx.Commit(ctx)
}

func (r *FeeRepository) GenerateInvoices(ctx context.Context, actorID, scheduleID int) (models.FeeInvoiceBatch, error) {
	var batch models.FeeInvoiceBatch
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return batch, err
	}
	defer tx.Rollback(ctx)
	if err := lockRoster(ctx, tx); err != nil {
		return batch, err
	}

	var cutoffReached bool
	err = tx.QueryRow(ctx, `
		SELECT enrollment_date <= CURRENT_DATE FROM fee_schedules WHERE id = $1 FOR UPDATE`, scheduleID).Scan(&cutoffReached)
	if errors.Is(err, pgx.ErrNoRows) {
		return batch, ErrFeeNotFound
	}
	if err != nil {
		return batch, err
	}
	if !cutoffReached {
		return batch, fmt.Errorf("%w: generate invoices on or after the enrollment cutoff", ErrFeeInput)
	}

	err = tx.QueryRow(ctx, `
		WITH eligible AS (
			SELECT DISTINCT e.student_id FROM fee_schedules s
			JOIN classes c ON c.academic_period_id = s.academic_period_id AND (s.class_id IS NULL OR c.id = s.class_id)
			JOIN enrollments e ON e.class_id = c.id AND e.starts_on <= s.enrollment_date
			    AND (e.ends_on IS NULL OR e.ends_on > s.enrollment_date)
			WHERE s.id = $1
		), created AS (
			INSERT INTO fee_invoices (student_id, title, description, amount, due_date, academic_period_id, fee_schedule_id)
			SELECT e.student_id, s.title, s.description, s.amount, s.due_date, s.academic_period_id, s.id
			FROM fee_schedules s CROSS JOIN eligible e WHERE s.id = $1
			ORDER BY e.student_id
			ON CONFLICT DO NOTHING RETURNING id
		)
		SELECT (SELECT COUNT(*) FROM eligible), (SELECT COUNT(*) FROM created)`, scheduleID).Scan(&batch.Eligible, &batch.Created)
	if err != nil {
		return batch, err
	}
	if batch.Created > 0 {
		if err = RecordAudit(ctx, tx, actorID, "generate_invoices", "fee_schedule", scheduleID); err != nil {
			return batch, err
		}
	}
	return batch, tx.Commit(ctx)
}
