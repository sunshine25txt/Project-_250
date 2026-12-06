package handler_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"school-management-backend/internal/database"
	"school-management-backend/internal/handler"
	"school-management-backend/internal/middleware"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

type schoolFixture struct {
	router                                                           chi.Router
	ctx                                                              context.Context
	db                                                               *pgxpool.Pool
	admin, teacher, outsider                                         *models.JWTClaims
	student, classmate, laterStudent                                 *models.JWTClaims
	class, laterClass, subject, year, period, laterYear, laterPeriod int
}

func newSchoolFixture(t *testing.T) schoolFixture {
	t.Helper()
	dsn := os.Getenv("ERP_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set ERP_TEST_DATABASE_URL to run PostgreSQL integration tests")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	adminDB, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(adminDB.Close)
	schema := "assessment_test_" + strconv.FormatInt(time.Now().UnixNano(), 10)
	if _, err := adminDB.Exec(ctx, "CREATE SCHEMA "+pgx.Identifier{schema}.Sanitize()); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		cleanupCtx, done := context.WithTimeout(context.Background(), 5*time.Second)
		defer done()
		if _, err := adminDB.Exec(cleanupCtx, "DROP SCHEMA "+pgx.Identifier{schema}.Sanitize()+" CASCADE"); err != nil {
			t.Error(err)
		}
	})

	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	cfg.ConnConfig.RuntimeParams["search_path"] = schema
	db, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err := database.Migrate(ctx, db); err != nil {
		t.Fatalf("restart migration: %v", err)
	}

	insertID := func(query string, args ...any) int {
		t.Helper()
		var id int
		if err := db.QueryRow(ctx, query+" RETURNING id", args...).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	account := func(name, role string) *models.JWTClaims {
		id := insertID(`INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, '!', $3)`,
			name, strings.ToLower(name)+"@example.test", role)
		return &models.JWTClaims{UserID: id, Role: role}
	}

	f := schoolFixture{ctx: ctx, db: db, router: chi.NewRouter()}
	f.admin = account("Administrator", models.RoleAdmin)
	f.teacher = account("ClassTeacher", models.RoleTeacher)
	f.outsider = account("OtherTeacher", models.RoleTeacher)
	f.student = account("FirstStudent", models.RoleStudent)
	f.classmate = account("Classmate", models.RoleStudent)
	f.laterStudent = account("LaterStudent", models.RoleStudent)

	f.year = insertID(`INSERT INTO academic_years (name, starts_on, ends_on) VALUES ('2025', '2025-01-01', '2025-12-31')`)
	f.laterYear = insertID(`INSERT INTO academic_years (name, starts_on, ends_on) VALUES ('2026', '2026-01-01', '2026-12-31')`)
	f.period = insertID(`INSERT INTO academic_periods (academic_year_id, term_no, name, starts_on, ends_on, status)
		VALUES ($1, 1, 'First term', '2025-01-01', '2025-12-31', 'closed')`, f.year)
	f.laterPeriod = insertID(`INSERT INTO academic_periods (academic_year_id, term_no, name, starts_on, ends_on, status)
		VALUES ($1, 1, 'First term', '2026-01-01', '2026-12-31', 'active')`, f.laterYear)
	var level int
	if err := db.QueryRow(ctx, `SELECT id FROM semesters WHERE name = 'Class 5'`).Scan(&level); err != nil {
		t.Fatal(err)
	}
	f.class = insertID(`INSERT INTO classes (name, section, teacher_id, academic_period_id, curriculum_level_id)
		VALUES ('Class 5', 'A', $1, $2, $3)`, f.teacher.UserID, f.period, level)
	f.laterClass = insertID(`INSERT INTO classes (name, section, teacher_id, academic_period_id, curriculum_level_id)
		VALUES ('Class 6', 'A', $1, $2, $3)`, f.outsider.UserID, f.laterPeriod, level)
	f.subject = insertID(`INSERT INTO curriculum_courses (semester_id, course_code, title)
		VALUES ($1, 'BN', 'Bangla')`, level)
	for _, item := range []struct {
		query string
		args  []any
	}{
		{`INSERT INTO class_subjects (class_id, subject_id) VALUES ($1, $2)`, []any{f.class, f.subject}},
		{`INSERT INTO enrollments (class_id, student_id, starts_on, ends_on)
			VALUES ($1, $2, '2025-01-01', '2026-01-01'), ($1, $3, '2025-01-01', '2026-01-01'),
			       ($4, $2, '2026-01-01', NULL), ($4, $5, '2026-01-01', NULL)`,
			[]any{f.class, f.student.UserID, f.classmate.UserID, f.laterClass, f.laterStudent.UserID}},
	} {
		if _, err := db.Exec(ctx, item.query, item.args...); err != nil {
			t.Fatal(err)
		}
	}

	gradeRepo := repository.NewGradeRepository(db)
	handler.NewGradeHandler(gradeRepo, service.NewGradeService(gradeRepo)).RegisterRoutes(f.router)
	handler.NewFeeHandler(repository.NewFeeRepository(db)).RegisterRoutes(f.router)
	return f
}

func (f schoolFixture) request(t *testing.T, actor *models.JWTClaims, method, path string, body any, status int) *httptest.ResponseRecorder {
	t.Helper()
	var payload []byte
	if body != nil {
		var err error
		payload, err = json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
	}
	ctx := context.WithValue(f.ctx, middleware.UserContextKey, actor)
	req := httptest.NewRequestWithContext(ctx, method, path, bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	res := httptest.NewRecorder()
	f.router.ServeHTTP(res, req)
	if res.Code != status {
		t.Fatalf("%s %s returned %d, want %d: %s", method, path, res.Code, status, res.Body.String())
	}
	return res
}

func responseJSON[T any](t *testing.T, response *httptest.ResponseRecorder) T {
	t.Helper()
	var result T
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatalf("invalid response: %v (%s)", err, response.Body.String())
	}
	return result
}

func TestExaminationWorkflow(t *testing.T) {
	f := newSchoolFixture(t)
	create := models.CreateExamRequest{ClassID: f.class, Name: "Annual exam", Date: "2025-11-15",
		Subjects: []models.ExamSubject{{SubjectID: f.subject, MaxScore: 80}}}
	f.request(t, f.teacher, http.MethodPost, "/exams", create, http.StatusForbidden)
	exam := responseJSON[models.Exam](t, f.request(t, f.admin, http.MethodPost, "/exams", create, http.StatusCreated))
	f.request(t, f.admin, http.MethodPost, "/exams", create, http.StatusConflict)
	path := fmt.Sprintf("/exams/%d", exam.ID)

	f.request(t, f.outsider, http.MethodGet, path, nil, http.StatusNotFound)
	f.request(t, f.student, http.MethodGet, path, nil, http.StatusNotFound)
	workflow := func(actor *models.JWTClaims, action string, expected int) *httptest.ResponseRecorder {
		t.Helper()
		return f.request(t, actor, http.MethodPost, path+"/workflow", map[string]string{"action": action}, expected)
	}
	marks := func(actor *models.JWTClaims, expected int, entries ...models.ExamMark) {
		t.Helper()
		f.request(t, actor, http.MethodPut, path+"/marks", map[string]any{"marks": entries}, expected)
	}

	score, high, classmateScore := 0.0, 81.0, 45.5
	entry := models.ExamMark{SubjectID: f.subject, StudentID: f.student.UserID, Score: &score}
	wrongClass := models.ExamMark{SubjectID: f.subject, StudentID: f.laterStudent.UserID, Score: &score}
	invalidScore := models.ExamMark{SubjectID: f.subject, StudentID: f.classmate.UserID, Score: &high}
	classmate := models.ExamMark{SubjectID: f.subject, StudentID: f.classmate.UserID, Score: &classmateScore}
	marks(f.outsider, http.StatusNotFound, entry)
	workflow(f.teacher, "submit", http.StatusBadRequest)
	marks(f.teacher, http.StatusBadRequest, entry, entry)
	marks(f.teacher, http.StatusBadRequest, entry, invalidScore)
	marks(f.teacher, http.StatusBadRequest, entry, wrongClass)
	empty := responseJSON[models.ExamDetails](t, f.request(t, f.teacher, http.MethodGet, path, nil, http.StatusOK))
	if len(empty.Marks) != 0 || len(empty.Candidates) != 2 {
		t.Fatalf("partial exam write or incorrect historical roster: %+v", empty)
	}
	marks(f.teacher, http.StatusNoContent, entry, classmate)
	marks(f.teacher, http.StatusNoContent, entry)
	workflow(f.teacher, "submit", http.StatusOK)
	workflow(f.teacher, "approve", http.StatusForbidden)
	workflow(f.admin, "approve", http.StatusOK)
	marks(f.teacher, http.StatusConflict, entry)
	f.request(t, f.student, http.MethodGet, path, nil, http.StatusNotFound)
	workflow(f.admin, "publish", http.StatusOK)
	if _, err := f.db.Exec(f.ctx, `UPDATE curriculum_courses SET title = 'Bangla revised' WHERE id = $1`, f.subject); err != nil {
		t.Fatal(err)
	}
	if _, err := f.db.Exec(f.ctx, `UPDATE classes SET archived_at = NOW() WHERE id = $1`, f.class); err != nil {
		t.Fatal(err)
	}
	details := responseJSON[models.ExamDetails](t, f.request(t, f.student, http.MethodGet, path, nil, http.StatusOK))
	if details.Status != "published" || len(details.Marks) != 1 || len(details.Candidates) != 1 ||
		*details.Marks[0].Score != score || details.Subjects[0].Name != "Bangla" {
		t.Fatalf("published marksheet lost ownership, score, or historical subject: %+v", details)
	}
	query := fmt.Sprintf("/grades?student_id=%d&academic_year_id=%d&academic_period_id=%d&exam_id=%d",
		f.classmate.UserID, f.year, f.period, exam.ID)
	results := responseJSON[[]models.ExamResult](t, f.request(t, f.student, http.MethodGet, query, nil, http.StatusOK))
	if len(results) != 1 || results[0].StudentID != f.student.UserID || results[0].SubjectID != f.subject {
		t.Fatalf("expected student-owned grade by stable IDs, got %+v", results)
	}
	query = fmt.Sprintf("/grades?academic_year_id=%d", f.laterYear)
	newYear := responseJSON[[]models.ExamResult](t, f.request(t, f.student, http.MethodGet, query, nil, http.StatusOK))
	if len(newYear) != 0 {
		t.Fatalf("previous year results leaked into the new academic year: %+v", newYear)
	}
}

func TestFeeScheduleAndPaymentHistory(t *testing.T) {
	f := newSchoolFixture(t)
	create := models.FeeSchedule{AcademicPeriodID: f.period, ClassID: f.class, Title: "Tuition",
		Amount: 1200.25, EnrollmentDate: "2025-10-01", DueDate: "2025-11-01"}
	schedule := responseJSON[models.FeeSchedule](t, f.request(t, f.admin, http.MethodPost, "/fee-schedules", create, http.StatusCreated))
	f.request(t, f.admin, http.MethodPost, "/fee-schedules", create, http.StatusConflict)
	generate := fmt.Sprintf("/fee-schedules/%d/generate", schedule.ID)
	batch := responseJSON[models.FeeInvoiceBatch](t, f.request(t, f.admin, http.MethodPost, generate, nil, http.StatusOK))
	again := responseJSON[models.FeeInvoiceBatch](t, f.request(t, f.admin, http.MethodPost, generate, nil, http.StatusOK))
	if batch.Created != 2 || batch.Eligible != 2 || again.Created != 0 || again.Eligible != 2 {
		t.Fatalf("bad roster or non-idempotent bulk issuance: first=%+v again=%+v", batch, again)
	}

	manual := models.IssueFeeRequest{
		CreateFeeInvoiceRequest: models.CreateFeeInvoiceRequest{StudentID: f.student.UserID, Title: "TUITION", Amount: 1200.25},
		AcademicPeriodID:        f.period,
	}
	f.request(t, f.admin, http.MethodPost, "/fees", manual, http.StatusConflict)
	manual.Title, manual.Amount, manual.AcademicPeriodID = "Materials", 125, f.laterPeriod
	f.request(t, f.admin, http.MethodPost, "/fees", manual, http.StatusCreated)
	fees := func(actor *models.JWTClaims, query string) []models.FeeDetails {
		t.Helper()
		return responseJSON[[]models.FeeDetails](t, f.request(t, actor, http.MethodGet, "/fees"+query, nil, http.StatusOK))
	}
	rows := fees(f.student, fmt.Sprintf("?student_id=%d", f.classmate.UserID))
	classmateRows := fees(f.classmate, "")
	if len(rows) != 2 || len(classmateRows) != 1 || rows[1].AcademicPeriodID != f.period || rows[1].Status != "due" ||
		rows[0].AcademicPeriodID != f.laterPeriod || rows[0].StudentID != f.student.UserID {
		t.Fatalf("incorrect account scope or historical invoices: %+v / %+v", rows, classmateRows)
	}
	path := fmt.Sprintf("/fees/%d", rows[1].ID)
	ref := func(reference string) map[string]string { return map[string]string{"reference": reference} }
	f.request(t, f.classmate, http.MethodPost, path+"/payment", ref("TRANSFER-001"), http.StatusNotFound)
	f.request(t, f.student, http.MethodPost, path+"/payment", ref("TRANSFER-001"), http.StatusOK)
	f.request(t, f.classmate, http.MethodPost, fmt.Sprintf("/fees/%d/payment", classmateRows[0].ID),
		ref(" transfer-001 "), http.StatusConflict)
	pending := fees(f.student, "")[1].Payments[0]

	review := func(actor *models.JWTClaims, payment int, status string, expected int) {
		t.Helper()
		f.request(t, actor, http.MethodPut, path+"/review", map[string]any{
			"payment_id": payment, "status": status, "note": "Checked in bank ledger",
		}, expected)
	}
	review(f.student, pending.ID, "paid", http.StatusForbidden)
	review(f.admin, pending.ID, "due", http.StatusOK)
	f.request(t, f.student, http.MethodPost, path+"/payment", ref("TRANSFER-002"), http.StatusOK)
	review(f.admin, pending.ID, "paid", http.StatusConflict)
	replacement := fees(f.student, "")[1].Payments[0]
	review(f.admin, replacement.ID, "paid", http.StatusOK)
	review(f.admin, replacement.ID, "paid", http.StatusConflict)
	if _, err := f.db.Exec(f.ctx, `UPDATE users SET archived_at = NOW(), is_active = FALSE WHERE id = $1`,
		f.student.UserID); err != nil {
		t.Fatal(err)
	}

	verified := fees(f.admin, fmt.Sprintf("?student_id=%d", f.student.UserID))[1]
	if verified.Status != "paid" || len(verified.Payments) != 2 ||
		verified.Payments[0].Status != "verified" || verified.Payments[0].Reference != "TRANSFER-002" ||
		verified.Payments[1].Status != "rejected" || verified.Payments[1].Reference != "TRANSFER-001" ||
		verified.Payments[0].Amount != verified.Amount || verified.Payments[1].ReviewedAt == nil {
		t.Fatalf("verified invoice or transfer attempt history incomplete after archiving: %+v", verified)
	}
}
