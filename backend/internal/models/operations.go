package models

import "time"

type TimetableEntry struct {
	ID          int    `json:"id"`
	ClassID     int    `json:"class_id"`
	ClassName   string `json:"class_name"`
	SubjectID   int    `json:"subject_id"`
	SubjectName string `json:"subject_name"`
	TeacherID   int    `json:"teacher_id"`
	TeacherName string `json:"teacher_name"`
	Room        string `json:"room"`
	Weekday     int    `json:"weekday"`
	StartMinute int    `json:"start_minute"`
	EndMinute   int    `json:"end_minute"`
	PeriodID    int    `json:"academic_period_id" db:"academic_period_id"`
	PeriodName  string `json:"academic_period_name" db:"academic_period_name"`
	Editable    bool   `json:"editable"`
}

type TimetableSubject struct {
	ID      int    `json:"id"`
	ClassID int    `json:"class_id"`
	Title   string `json:"title"`
}

type SearchResult struct {
	ID     int    `json:"id"`
	Kind   string `json:"kind"`
	Label  string `json:"label"`
	Detail string `json:"detail"`
}

type AnnouncementItem struct {
	ID         int       `json:"id"`
	Title      string    `json:"title"`
	Content    string    `json:"content"`
	Category   string    `json:"category"`
	Audience   string    `json:"audience"`
	ClassID    *int      `json:"class_id,omitempty"`
	ClassName  *string   `json:"class_name,omitempty"`
	AuthorID   *int      `json:"author_id,omitempty"`
	AuthorName *string   `json:"author_name,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
	Read       bool      `json:"read"`
}

type AnnouncementClass struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

type Admission struct {
	AdmissionInput
	ID        int       `json:"id"`
	Status    string    `json:"status"`
	StudentID *int      `json:"student_id,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type AdmissionInput struct {
	Name          string `json:"name"`
	Email         string `json:"email"`
	Phone         string `json:"phone"`
	DateOfBirth   string `json:"date_of_birth"`
	Gender        string `json:"gender"`
	FatherName    string `json:"father_name"`
	MotherName    string `json:"mother_name"`
	GuardianPhone string `json:"guardian_phone"`
	Address       string `json:"address"`
	Notes         string `json:"notes"`
}

type TeacherAttendance struct {
	TeacherID   int    `json:"teacher_id"`
	TeacherName string `json:"teacher_name"`
	Status      string `json:"status"`
}

type LeaveRequest struct {
	ID         int        `json:"id"`
	UserID     int        `json:"user_id"`
	UserName   string     `json:"user_name"`
	StartsOn   string     `json:"starts_on"`
	EndsOn     string     `json:"ends_on"`
	Reason     string     `json:"reason"`
	Status     string     `json:"status"`
	ReviewedBy *int       `json:"reviewed_by,omitempty"`
	ReviewedAt *time.Time `json:"reviewed_at,omitempty"`
	CreatedAt  time.Time  `json:"created_at"`
}

type AttendanceCorrection struct {
	ID             int       `json:"id"`
	AttendanceID   int       `json:"attendance_id"`
	StudentName    string    `json:"student_name"`
	ClassName      string    `json:"class_name"`
	Date           string    `json:"date"`
	RequesterName  string    `json:"requester_name"`
	OriginalStatus string    `json:"original_status"`
	NewStatus      string    `json:"new_status"`
	Reason         string    `json:"reason"`
	Status         string    `json:"status"`
	CreatedAt      time.Time `json:"created_at"`
}

type AttendanceCounts struct {
	Present int `json:"present"`
	Absent  int `json:"absent"`
	Late    int `json:"late"`
	Excused int `json:"excused"`
	Total   int `json:"total"`
}

type ClassAttendanceSummary struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	AttendanceCounts
}

type AttendanceTrendDay struct {
	Day string `json:"day"`
	AttendanceCounts
}

type LowAttendanceStudent struct {
	ID         int     `json:"id"`
	Name       string  `json:"name"`
	ClassName  string  `json:"class_name"`
	Rate       float64 `json:"rate"`
	DaysMissed int     `json:"days_missed"`
}

type SchoolStats struct {
	TotalStudents   int                      `json:"total_students"`
	TotalTeachers   int                      `json:"total_teachers"`
	TotalClasses    int                      `json:"total_classes"`
	Daily           AttendanceCounts         `json:"daily"`
	Weekly          AttendanceCounts         `json:"weekly"`
	TeachersPresent int                      `json:"teachers_present"`
	ExpectedSheets  int                      `json:"expected_sheets"`
	SubmittedSheets int                      `json:"submitted_sheets"`
	WeeklyTrend     []AttendanceTrendDay     `json:"weekly_trend"`
	ClassAttendance []ClassAttendanceSummary `json:"class_attendance"`
	LowAttendance   []LowAttendanceStudent   `json:"low_attendance"`
}

type SchoolReport struct {
	Attendance  []ClassAttendanceSummary `json:"attendance"`
	ExamCounts  map[string]int           `json:"exam_counts"`
	Invoices    int                      `json:"invoices"`
	Billed      string                   `json:"billed"`
	Collected   string                   `json:"collected"`
	Outstanding string                   `json:"outstanding"`
}
