package handler_test

import (
	"fmt"
	"net/http"
	"testing"

	"school-management-backend/internal/handler"
	"school-management-backend/internal/models"
)

func TestDashboardAndAttendanceOperations(t *testing.T) {
	f := newSchoolFixture(t)
	handler.RegisterOperationsRoutes(f.router, f.db)
	const day = "2026-02-02"
	statsPath := fmt.Sprintf("/stats?date=%s&academic_period_id=%d", day, f.laterPeriod)
	readStats := func(actor *models.JWTClaims) models.SchoolStats {
		return responseJSON[models.SchoolStats](t, f.request(t, actor, http.MethodGet, statsPath, nil, http.StatusOK))
	}
	if stats := readStats(f.admin); stats.Daily.Total != 0 || stats.ExpectedSheets != 0 || len(stats.WeeklyTrend) != 7 {
		t.Fatalf("zero attendance summary: %+v", stats)
	}
	var attendanceID int
	err := f.db.QueryRow(f.ctx, `
		INSERT INTO attendance (class_id,student_id,date,status,enrollment_id)
		SELECT class_id,student_id,$3::date,'absent',id FROM enrollments WHERE class_id=$1 AND student_id=$2
		RETURNING id`, f.laterClass, f.student.UserID, day).Scan(&attendanceID)
	if err != nil {
		t.Fatal(err)
	}
	f.request(t, f.admin, http.MethodPut, "/teacher-attendance", map[string]any{
		"date": day, "records": []models.TeacherAttendance{{TeacherID: f.outsider.UserID, Status: "late"}},
	}, http.StatusNoContent)
	if stats := readStats(f.admin); stats.Daily.Absent != 1 || stats.TeachersPresent != 1 || len(stats.LowAttendance) != 1 {
		t.Fatalf("attendance totals after recording: %+v", stats)
	}
	if stats := readStats(f.laterStudent); stats.Daily.Total != 0 || len(stats.LowAttendance) != 0 {
		t.Fatalf("student saw classmate's attendance: %+v", stats)
	}
	if stats := readStats(f.teacher); stats.Daily.Total != 0 || stats.TotalClasses != 0 {
		t.Fatalf("teacher saw an unassigned class: %+v", stats)
	}

	correction := map[string]any{"attendance_id": attendanceID, "original_status": "absent", "new_status": "present", "reason": "Teacher confirmed student was in class"}
	f.request(t, f.teacher, http.MethodPost, "/attendance-corrections", correction, http.StatusConflict)
	request := responseJSON[map[string]int](t, f.request(t, f.outsider, http.MethodPost, "/attendance-corrections", correction, http.StatusCreated))
	f.request(t, f.outsider, http.MethodPost, "/attendance-corrections", correction, http.StatusConflict)
	path := fmt.Sprintf("/attendance-corrections/%d/review", request["id"])
	f.request(t, f.outsider, http.MethodPut, path, map[string]string{"status": "approved"}, http.StatusForbidden)
	f.request(t, f.admin, http.MethodPut, path, map[string]string{"status": "approved"}, http.StatusNoContent)
	if stats := readStats(f.admin); stats.Daily.Present != 1 || stats.Daily.Absent != 0 || len(stats.LowAttendance) != 0 {
		t.Fatalf("attendance correction was not reflected: %+v", stats)
	}
	reportPath := fmt.Sprintf("/school-report?from=%s&until=%s&class_id=%d", day, day, f.laterClass)
	f.request(t, f.outsider, http.MethodGet, reportPath, nil, http.StatusForbidden)
	report := responseJSON[models.SchoolReport](t, f.request(t, f.admin, http.MethodGet, reportPath, nil, http.StatusOK))
	if report.Invoices != 0 || len(report.Attendance) != 1 || report.Attendance[0].Present != 1 {
		t.Fatalf("report did not reflect recorded attendance: %+v", report)
	}
}

func TestClassAnnouncements(t *testing.T) {
	f := newSchoolFixture(t)
	handler.RegisterOperationsRoutes(f.router, f.db)
	makeClass := func(section string, teacher, student int) int {
		t.Helper()
		var id int
		if err := f.db.QueryRow(f.ctx, `INSERT INTO classes(name,section,teacher_id)
			VALUES ('Class 7',$1,$2) RETURNING id`, section, teacher).Scan(&id); err != nil {
			t.Fatal(err)
		}
		if _, err := f.db.Exec(f.ctx, `INSERT INTO enrollments(class_id,student_id,starts_on)
			VALUES ($1,$2,CURRENT_DATE)`, id, student); err != nil {
			t.Fatal(err)
		}
		return id
	}
	a := makeClass("A", f.teacher.UserID, f.student.UserID)
	b := makeClass("B", f.outsider.UserID, f.classmate.UserID)
	const path = "/announcements"
	input := map[string]any{"title": "Reading assignment", "content": "Read chapter two.", "audience": "class"}
	f.request(t, f.teacher, http.MethodPost, path, input, http.StatusBadRequest)
	input["class_id"] = b
	f.request(t, f.teacher, http.MethodPost, path, input, http.StatusNotFound)

	var slot int
	if err := f.db.QueryRow(f.ctx, `INSERT INTO timetable_entries(class_id,subject_id,teacher_id,room,weekday,start_minute,end_minute)
		VALUES ($1,$2,$3,'Room 2',1,540,600) RETURNING id`, b, f.subject, f.teacher.UserID).Scan(&slot); err != nil {
		t.Fatal(err)
	}
	choices := responseJSON[[]models.AnnouncementClass](t, f.request(t, f.teacher, http.MethodGet, path+"/classes", nil, http.StatusOK))
	if len(choices) != 2 || choices[0].ID != a || choices[1].ID != b {
		t.Fatalf("expected assigned and timetabled sections, got %+v", choices)
	}
	input["class_id"] = a
	f.request(t, f.student, http.MethodPost, path, input, http.StatusForbidden)
	notice := responseJSON[models.AnnouncementItem](t, f.request(t, f.teacher, http.MethodPost, path, input, http.StatusCreated))
	if notice.ClassID == nil || *notice.ClassID != a || notice.ClassName == nil || *notice.ClassName != "Class 7 · A" {
		t.Fatalf("wrong class on created notice: %+v", notice)
	}
	item := fmt.Sprintf("%s/%d", path, notice.ID)
	list := fmt.Sprintf("%s?id=%d", path, notice.ID)
	checkVisibility := func(actor *models.JWTClaims, want, unread int) {
		t.Helper()
		rows := responseJSON[[]models.AnnouncementItem](t, f.request(t, actor, http.MethodGet, list, nil, http.StatusOK))
		hits := responseJSON[[]models.SearchResult](t, f.request(t, actor, http.MethodGet, "/search?q=Reading", nil, http.StatusOK))
		badge := responseJSON[map[string]int](t, f.request(t, actor, http.MethodGet, path+"/unread", nil, http.StatusOK))
		if len(rows) != want || len(hits) != want || badge["count"] != unread {
			t.Fatalf("user %d: feed=%+v search=%+v unread=%+v", actor.UserID, rows, hits, badge)
		}
	}
	checkVisibility(f.student, 1, 1)
	checkVisibility(f.classmate, 0, 0)
	checkVisibility(f.teacher, 1, 1)
	checkVisibility(f.outsider, 0, 0)
	checkVisibility(f.admin, 1, 1)
	f.request(t, f.classmate, http.MethodPut, item+"/read", nil, http.StatusNotFound)
	f.request(t, f.classmate, http.MethodPut, path+"/read", nil, http.StatusNoContent)
	f.request(t, f.student, http.MethodPut, item+"/read", nil, http.StatusNoContent)
	checkVisibility(f.student, 1, 0)
	f.request(t, f.outsider, http.MethodPut, item, input, http.StatusNotFound)
	f.request(t, f.outsider, http.MethodDelete, item, nil, http.StatusNotFound)

	input["class_id"] = b
	f.request(t, f.teacher, http.MethodPut, item, input, http.StatusOK)
	checkVisibility(f.student, 0, 0)
	checkVisibility(f.classmate, 1, 1)
	if _, err := f.db.Exec(f.ctx, `UPDATE enrollments SET ends_on=CURRENT_DATE WHERE class_id=$1 AND student_id=$2`, b, f.classmate.UserID); err != nil {
		t.Fatal(err)
	}
	checkVisibility(f.classmate, 0, 0)
	if _, err := f.db.Exec(f.ctx, `UPDATE timetable_entries SET archived_at=NOW() WHERE id=$1`, slot); err != nil {
		t.Fatal(err)
	}
	f.request(t, f.teacher, http.MethodPost, path, input, http.StatusNotFound)
	f.request(t, f.teacher, http.MethodDelete, item, nil, http.StatusNotFound)
	f.request(t, f.admin, http.MethodDelete, item, nil, http.StatusNoContent)
	checkVisibility(f.admin, 0, 0)
}

func TestTimetableAnnouncementsAdmissionsAndLeave(t *testing.T) {
	f := newSchoolFixture(t)
	handler.RegisterOperationsRoutes(f.router, f.db)
	if _, err := f.db.Exec(f.ctx, "INSERT INTO class_subjects VALUES ($1,$2)", f.laterClass, f.subject); err != nil {
		t.Fatal(err)
	}
	slot := models.TimetableEntry{ClassID: f.laterClass, SubjectID: f.subject, TeacherID: f.outsider.UserID, Room: "Room 2", Weekday: 0, StartMinute: 540, EndMinute: 600}
	entry := responseJSON[map[string]int](t, f.request(t, f.admin, http.MethodPost, "/timetable", slot, http.StatusCreated))
	slot.Room, slot.StartMinute = "room 2", 570
	f.request(t, f.admin, http.MethodPost, "/timetable", slot, http.StatusConflict)
	f.request(t, f.outsider, http.MethodPost, "/timetable", slot, http.StatusForbidden)
	timetablePath := fmt.Sprintf("/timetable?academic_period_id=%d&weekday=0", f.laterPeriod)
	assigned := responseJSON[[]models.TimetableEntry](t, f.request(t, f.outsider, http.MethodGet, timetablePath, nil, http.StatusOK))
	unassigned := responseJSON[[]models.TimetableEntry](t, f.request(t, f.teacher, http.MethodGet, timetablePath, nil, http.StatusOK))
	if len(assigned) != 1 || assigned[0].ID != entry["id"] || len(unassigned) != 0 {
		t.Fatalf("timetable role scope: assigned=%+v unassigned=%+v", assigned, unassigned)
	}
	f.request(t, f.admin, http.MethodDelete, fmt.Sprintf("/timetable/%d", entry["id"]), nil, http.StatusNoContent)

	notices := "/announcements"
	input := map[string]string{"title": "Faculty meeting", "content": "Bring the assessment report.", "audience": "all"}
	f.request(t, f.teacher, http.MethodPost, notices, input, http.StatusBadRequest)
	input["audience"] = "teacher"
	notice := responseJSON[models.AnnouncementItem](t, f.request(t, f.teacher, http.MethodPost, notices, input, http.StatusCreated))
	read := fmt.Sprintf("%s/%d/read", notices, notice.ID)
	f.request(t, f.student, http.MethodPut, read, nil, http.StatusNotFound)
	f.request(t, f.outsider, http.MethodPut, read, nil, http.StatusNoContent)
	unread := responseJSON[map[string]int](t, f.request(t, f.outsider, http.MethodGet, notices+"/unread", nil, http.StatusOK))
	if unread["count"] != 0 {
		t.Fatalf("announcement read receipt missing: %+v", unread)
	}
	results := responseJSON[[]models.SearchResult](t, f.request(t, f.student, http.MethodGet, "/search?q=Faculty", nil, http.StatusOK))
	if len(results) != 0 {
		t.Fatalf("student search exposed a teacher announcement: %+v", results)
	}

	const admissions = "/admissions"
	applicant := models.AdmissionInput{Name: "Applicant", Email: "applicant@example.test", GuardianPhone: "0123456789"}
	f.request(t, f.student, http.MethodPost, admissions, applicant, http.StatusForbidden)
	application := responseJSON[map[string]int](t, f.request(t, f.admin, http.MethodPost, admissions, applicant, http.StatusCreated))
	f.request(t, f.admin, http.MethodPost, admissions, applicant, http.StatusConflict)
	f.request(t, f.admin, http.MethodPut, fmt.Sprintf("%s/%d/review", admissions, application["id"]), map[string]string{"status": "approved"}, http.StatusNoContent)
	applications := responseJSON[[]models.Admission](t, f.request(t, f.admin, http.MethodGet, admissions+"?status=approved", nil, http.StatusOK))
	if len(applications) != 1 || applications[0].GuardianPhone != applicant.GuardianPhone {
		t.Fatalf("admission fields were not read back: %+v", applications)
	}

	const leave = "/leave-requests"
	request := map[string]any{"starts_on": "2026-03-01", "ends_on": "2026-03-02", "reason": "Medical appointment"}
	first := responseJSON[map[string]int](t, f.request(t, f.student, http.MethodPost, leave, request, http.StatusCreated))
	f.request(t, f.student, http.MethodPost, leave, request, http.StatusConflict)
	f.request(t, f.admin, http.MethodPut, fmt.Sprintf("%s/%d/review", leave, first["id"]), map[string]string{"status": "approved"}, http.StatusNoContent)
	requests := responseJSON[[]models.LeaveRequest](t, f.request(t, f.student, http.MethodGet, leave, nil, http.StatusOK))
	if len(requests) != 1 || requests[0].Status != "approved" {
		t.Fatalf("leave decision was not persisted: %+v", requests)
	}
}
