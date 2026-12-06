package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"school-management-backend/internal/config"
	"school-management-backend/internal/database"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
	"school-management-backend/internal/service"
)

func TestProtectedRoutesAndCORS(t *testing.T) {
	for _, allow := range []bool{false, true} {
		cfg := &config.Config{}
		if allow {
			cfg.AllowedOrigins = []string{"https://erp.school.test"}
		}
		router := buildRouter(cfg, nil)
		req := httptest.NewRequest(http.MethodOptions, "/api/classes", nil)
		req.Header.Set("Origin", "https://erp.school.test")
		req.Header.Set("Access-Control-Request-Method", "GET")
		req.Header.Set("Access-Control-Request-Headers", "Authorization")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if granted := rec.Header().Get("Access-Control-Allow-Origin"); (granted == "https://erp.school.test") != allow {
			t.Fatalf("allow=%v, CORS granted to %q", allow, granted)
		}

		req = httptest.NewRequest(http.MethodGet, "/api/classes", nil)
		req.Header.Set("Origin", "https://other.school.test")
		rec = httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized || rec.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Fatalf("unexpected anonymous or cross-origin response: status=%d", rec.Code)
		}
	}
}

func TestSchoolEnrollmentAndAttendance(t *testing.T) {
	url := os.Getenv("ERP_TEST_DATABASE_URL")
	if url == "" {
		t.Skip("ERP_TEST_DATABASE_URL is required for PostgreSQL integration")
	}
	ctx := t.Context()
	management, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer management.Close()
	schema := "school_core_test_" + strconv.FormatInt(time.Now().UnixNano(), 10)
	schemaName := pgx.Identifier{schema}.Sanitize()
	if _, err := management.Exec(ctx, "CREATE SCHEMA "+schemaName); err != nil {
		t.Fatal(err)
	}
	// The integration schema is isolated even when the server database already has application data.
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if _, err := management.Exec(ctx, "DROP SCHEMA "+schemaName+" CASCADE"); err != nil {
			t.Errorf("remove disposable schema: %v", err)
		}
	}()
	pgCfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	pgCfg.ConnConfig.RuntimeParams["search_path"] = schema
	pool, err := pgxpool.NewWithConfig(ctx, pgCfg)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	for i := 0; i < 2; i++ {
		if err := database.Migrate(ctx, pool); err != nil {
			t.Fatal(err)
		}
	}
	cfg := &config.Config{
		JWTSecret:              "temporary-per-test-key-at-least-32-bytes",
		BootstrapAdminName:     "Integration Administrator",
		BootstrapAdminEmail:    "admin@suite.test",
		BootstrapAdminPassword: "Test-only-admin-passphrase",
		InsecureCookies:        true,
	}
	if err := service.NewAuthService(repository.NewUserRepository(pool), cfg).BootstrapAdmin(ctx); err != nil {
		t.Fatal(err)
	}
	router := buildRouter(cfg, pool)
	call := func(method, path, token string, payload any, expected int, response any) {
		t.Helper()
		var body []byte
		if payload != nil {
			var err error
			body, err = json.Marshal(payload)
			if err != nil {
				t.Fatal(err)
			}
		}
		req := httptest.NewRequest(method, "/api"+path, bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != expected {
			t.Fatalf("%s %s: got %d, want %d (%s)", method, path, rec.Code, expected, rec.Body.String())
		}
		if response != nil {
			if err := json.Unmarshal(rec.Body.Bytes(), response); err != nil {
				t.Fatalf("%s %s: %v", method, path, err)
			}
		}
	}
	login := func(email, password string) string {
		var result models.LoginResponse
		call("POST", "/auth/login", "", models.LoginRequest{Email: email, Password: password}, 200, &result)
		if result.Token == "" {
			t.Fatal("successful sign-in did not return an access token")
		}
		return result.Token
	}
	admin := login(cfg.BootstrapAdminEmail, cfg.BootstrapAdminPassword)
	var starts, today, next, ends string
	if err := pool.QueryRow(ctx, "SELECT (CURRENT_DATE-30)::text,CURRENT_DATE::text,(CURRENT_DATE+1)::text,(CURRENT_DATE+30)::text").Scan(&starts, &today, &next, &ends); err != nil {
		t.Fatal(err)
	}
	var year models.AcademicYear
	call("POST", "/academic/years", admin, models.AcademicYear{Name: "Integration school year", StartsOn: starts, EndsOn: ends}, 201, &year)
	makePeriod := func(name, start, end string, term int) models.AcademicPeriod {
		var period models.AcademicPeriod
		call("POST", "/academic/periods", admin, models.AcademicPeriod{
			AcademicYearID: year.ID, TermNo: term, Name: name, StartsOn: start, EndsOn: end,
		}, 201, &period)
		return period
	}
	current := makePeriod("Semester one", starts, today, 1)
	future := makePeriod("Semester two", next, ends, 2)
	transition := func(id int, status string, code int) {
		call("POST", fmt.Sprintf("/academic/periods/%d/transition", id), admin, map[string]string{"status": status}, code, nil)
	}
	transition(future.ID, "active", 400)
	transition(current.ID, "active", 204)
	var levels []models.Semester
	call("GET", "/semesters", admin, nil, 200, &levels)
	if len(levels) != 10 {
		t.Fatalf("received %d curriculum levels, expected 10", len(levels))
	}
	const pw = "One-time-suite-password"
	makeUser := func(role, name, email string, classID int, want int, dest any) {
		call("POST", "/users", admin, map[string]any{
			"name": name, "email": email, "role": role, "password": pw, "class_id": classID,
			"date_of_birth": "2014-02-01", "gender": "Female", "father_name": "First parent", "mother_name": "Second parent",
			"phone": "1234", "guardian_phone": "5678", "address": "School Road", "roll_number": "17", "academic_group": "General",
		}, want, dest)
	}
	var teacher models.UserResponse
	makeUser("teacher", "Integration Teacher", "teacher@suite.test", 0, 201, &teacher)
	teacherToken := login(teacher.Email, pw)
	makeClass := func(name string, periodID, levelID int, assigned *int) models.Class {
		var class models.Class
		call("POST", "/classes", admin, models.CreateClassRequest{
			Name: name, Section: "A", Room: "Room 1", AcademicPeriodID: &periodID, CurriculumLevelID: &levelID, TeacherID: assigned,
		}, 201, &class)
		return class
	}
	class := makeClass("Grade One", current.ID, levels[0].ID, &teacher.ID)
	other := makeClass("Grade Two", future.ID, levels[1].ID, nil)
	var subject models.CurriculumCourse
	call("POST", "/courses", admin, models.SaveCurriculumCourseRequest{
		SemesterID: levels[0].ID, Code: "ART", Title: "School Arts", AcademicGroup: "General", IsOption: true,
	}, 201, &subject)
	call("PUT", fmt.Sprintf("/classes/%d/subjects", class.ID), admin, map[string][]int{"subject_ids": {subject.ID}}, 204, nil)
	makeUser("student", "Rejected account", "reject@suite.test", 99999, 400, nil)
	var rejected int
	if err := pool.QueryRow(ctx, "SELECT count(*) FROM users WHERE email='reject@suite.test'").Scan(&rejected); err != nil || rejected != 0 {
		t.Fatalf("invalid enrollment did not roll back account: count=%d err=%v", rejected, err)
	}
	var student models.UserResponse
	call("POST", "/users", admin, map[string]any{
		"name": "First student", "email": "student@suite.test", "password": pw, "role": "student", "class_id": class.ID,
		"date_of_birth": "2014-02-01", "gender": "Female", "father_name": "First parent", "mother_name": "Second parent",
		"phone": "1234", "guardian_phone": "5678", "address": "School Road", "roll_number": "17", "academic_group": "General",
		"section": "A", "optional_subject": "ART",
	}, 201, &student)
	if student.ClassID != class.ID || student.DateOfBirth != "2014-02-01" || student.GuardianPhone != "5678" || student.OptionalSubject != "ART" {
		t.Fatalf("student data not persisted: %+v", student)
	}
	studentPath := fmt.Sprintf("/users/%d", student.ID)
	studentToken := login(student.Email, pw)
	auditPath := "/audit"
	call("GET", auditPath, teacherToken, nil, 403, nil)
	call("GET", fmt.Sprintf("/users/%d", teacher.ID), studentToken, nil, 403, nil)
	call("GET", fmt.Sprintf("/attendance/student?student_id=%d", student.ID), studentToken, nil, 403, nil)
	var studentClass models.ClassDetail
	call("GET", fmt.Sprintf("/classes/%d", class.ID), studentToken, nil, 200, &studentClass)
	if len(studentClass.Students) != 0 {
		t.Fatal("student could read class roster")
	}
	call("GET", fmt.Sprintf("/attendance?class_id=%d&date=%s", other.ID, today), teacherToken, nil, 403, nil)
	call("PATCH", studentPath, admin, map[string]string{"name": "First student updated", "phone": "9999"}, 200, &student)
	if student.Phone != "9999" || student.RollNumber != "17" || student.AcademicGroup != "General" || student.OptionalSubject != "ART" || student.Section != "A" {
		t.Fatalf("contact update altered academic information: %+v", student)
	}
	call("PUT", fmt.Sprintf("/courses/%d", subject.ID), admin, models.SaveCurriculumCourseRequest{
		SemesterID: levels[0].ID, Code: "ART-NEW", Title: "Visual Arts", AcademicGroup: "General", IsOption: true,
	}, 200, &subject)
	var enrolledSubjects []models.CurriculumCourse
	call("GET", "/courses", studentToken, nil, 200, &enrolledSubjects)
	if len(enrolledSubjects) != 1 || enrolledSubjects[0].ID != subject.ID || enrolledSubjects[0].Code != "ART-NEW" {
		t.Fatalf("renaming an assigned subject removed it from student curriculum: %+v", enrolledSubjects)
	}
	call("PUT", fmt.Sprintf("/classes/%d", class.ID), admin, models.CreateClassRequest{
		Name: class.Name, Section: class.Section, Room: "Room 2", Schedule: "Sunday morning", TeacherID: &teacher.ID,
	}, 200, &class)
	if class.Room != "Room 2" || class.Schedule != "Sunday morning" || class.CurriculumLevelID == nil {
		t.Fatalf("class edits failed to preserve placement: %+v", class)
	}

	rosterPath := fmt.Sprintf("/attendance?class_id=%d&date=%s", class.ID, today)
	var roster []models.AttendanceRecord
	call("GET", rosterPath, teacherToken, nil, 200, &roster)
	if len(roster) != 1 || roster[0].Status != "" {
		t.Fatalf("expected one unmarked student, got %+v", roster)
	}
	makeUser("student", "Second student", "second@suite.test", class.ID, 201, nil)
	stale := models.SaveAttendanceRequest{ClassID: class.ID, Date: today, Records: []models.AttendanceItem{{
		StudentID: student.ID, EnrollmentID: roster[0].EnrollmentID, Status: "present",
	}}}
	call("POST", "/attendance", teacherToken, stale, 409, nil)
	call("GET", rosterPath, teacherToken, nil, 200, &roster)
	if len(roster) != 2 {
		t.Fatalf("expected newly enrolled student on refreshed roster, got %+v", roster)
	}
	sheet := models.SaveAttendanceRequest{ClassID: class.ID, Date: today}
	for _, row := range roster {
		sheet.Records = append(sheet.Records, models.AttendanceItem{StudentID: row.StudentID, EnrollmentID: row.EnrollmentID, Status: "present"})
	}
	call("POST", "/attendance", teacherToken, sheet, 200, nil)
	call("POST", "/attendance", teacherToken, sheet, 409, nil)

	historyPath := fmt.Sprintf("/students/%d/enrollments", student.ID)
	call("POST", "/academic/enrollments", admin, models.MoveStudentsRequest{ClassID: other.ID, StudentIDs: []int{student.ID, 99999}, EffectiveOn: next}, 400, nil)
	var history []models.EnrollmentHistory
	call("GET", historyPath, admin, nil, 200, &history)
	if len(history) != 1 {
		t.Fatalf("partially applied rejected bulk enrollment: %+v", history)
	}
	call("POST", "/academic/enrollments", admin, models.MoveStudentsRequest{ClassID: other.ID, StudentIDs: []int{student.ID}, EffectiveOn: next}, 204, nil)
	call("GET", historyPath, admin, nil, 200, &history)
	if len(history) != 2 || history[0].ClassID != other.ID || history[1].ClassID != class.ID || history[1].Ends != next {
		t.Fatalf("promotion history not preserved: %+v", history)
	}
	if _, err := pool.Exec(ctx, "INSERT INTO fee_invoices(student_id,title,amount,academic_period_id) VALUES($1,'Integration fee',20,$2)", student.ID, current.ID); err != nil {
		t.Fatal(err)
	}
	call("DELETE", studentPath, admin, nil, 200, nil)
	call("GET", "/auth/me", studentToken, nil, 401, nil)
	call("GET", historyPath, admin, nil, 200, &history)
	if len(history) != 2 {
		t.Fatalf("archive unexpectedly changed enrollment history: %+v", history)
	}
	call("DELETE", fmt.Sprintf("/courses/%d", subject.ID), admin, nil, 204, nil)
	call("DELETE", fmt.Sprintf("/classes/%d", class.ID), admin, nil, 204, nil)
	if err := database.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	var courses []models.CurriculumCourse
	call("GET", "/courses", admin, nil, 200, &courses)
	if len(courses) != 0 {
		t.Fatalf("archived curriculum returned after migration rerun: %+v", courses)
	}
	var attendance, invoices int
	if err := pool.QueryRow(ctx, "SELECT (SELECT count(*) FROM attendance WHERE student_id=$1),(SELECT count(*) FROM fee_invoices WHERE student_id=$1)", student.ID).Scan(&attendance, &invoices); err != nil || attendance != 1 || invoices != 1 {
		t.Fatalf("archive changed attendance or fee history: attendance=%d invoices=%d err=%v", attendance, invoices, err)
	}
}
