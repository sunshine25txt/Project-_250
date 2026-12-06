package models

import (
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// Role constants
const (
	RoleAdmin   = "admin"
	RoleTeacher = "teacher"
	RoleStudent = "student"
)

// User represents a user entity
type User struct {
	StudentProfile
	ClassID         int       `json:"class_id,omitempty"`
	ID              int       `json:"id"`
	Name            string    `json:"name"`
	Email           string    `json:"email"`
	PasswordHash    string    `json:"-"`
	Role            string    `json:"role"`
	Phone           string    `json:"phone,omitempty"`
	AvatarURL       string    `json:"avatar_url,omitempty"`
	SemesterID      int       `json:"semester_id,omitempty"`
	SemesterName    string    `json:"semester_name,omitempty"`
	AcademicGroup   string    `json:"academic_group,omitempty"`
	RollNumber      string    `json:"roll_number,omitempty"`
	Section         string    `json:"section,omitempty"`
	OptionalSubject string    `json:"optional_subject,omitempty"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type UserResponse struct {
	StudentProfile
	ArchivedAt      *time.Time `json:"archived_at,omitempty"`
	ClassID         int        `json:"class_id,omitempty"`
	ID              int        `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	Role            string     `json:"role"`
	Phone           string     `json:"phone,omitempty"`
	AvatarURL       string     `json:"avatar_url,omitempty"`
	SemesterID      int        `json:"semester_id,omitempty"`
	SemesterName    string     `json:"semester_name,omitempty"`
	AcademicGroup   string     `json:"academic_group,omitempty"`
	RollNumber      string     `json:"roll_number,omitempty"`
	Section         string     `json:"section,omitempty"`
	OptionalSubject string     `json:"optional_subject,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
}

func (u *User) ToResponse() UserResponse {
	return UserResponse{
		StudentProfile:  u.StudentProfile,
		ClassID:         u.ClassID,
		ID:              u.ID,
		Name:            u.Name,
		Email:           u.Email,
		Role:            u.Role,
		Phone:           u.Phone,
		AvatarURL:       u.AvatarURL,
		SemesterID:      u.SemesterID,
		SemesterName:    u.SemesterName,
		AcademicGroup:   u.AcademicGroup,
		RollNumber:      u.RollNumber,
		Section:         u.Section,
		OptionalSubject: u.OptionalSubject,
		CreatedAt:       u.CreatedAt,
	}
}

// Auth DTOs
type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type UpdateProfileRequest struct {
	Name      string `json:"name"`
	AvatarURL string `json:"avatar_url"`
}

type GoogleAuthRequest struct {
	IDToken string `json:"id_token"`
	Name    string `json:"name,omitempty"`
	Role    string `json:"role,omitempty"`
	Phone   string `json:"phone,omitempty"`
}

type GoogleProfile struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

type ForgotPasswordRequest struct {
	Email string `json:"email"`
}

type ResetPasswordRequest struct {
	Email       string `json:"email"`
	OTP         string `json:"otp"`
	NewPassword string `json:"new_password"`
}

type LoginResponse struct {
	Token             string         `json:"token,omitempty"`
	User              UserResponse   `json:"user,omitempty"`
	NeedsRegistration bool           `json:"needs_registration,omitempty"`
	GoogleProfile     *GoogleProfile `json:"google_profile,omitempty"`
}

type CreateUserRequest struct {
	StudentProfile
	EnrollmentDetails
	ClassID     int    `json:"class_id"`
	AdmissionID int    `json:"admission_id,omitempty"`
	Section     string `json:"section,omitempty"`
	Name        string `json:"name"`
	Email       string `json:"email"`
	Password    string `json:"password"`
	Role        string `json:"role"`
	Phone       string `json:"phone,omitempty"`
}

const SessionTokenIssuer = "school-management-api"

type JWTClaims struct {
	UserID int    `json:"user_id"`
	Email  string `json:"email"`
	Role   string `json:"role"`
	Name   string `json:"name"`
	jwt.RegisteredClaims
}

// Class represents a course/class
type Class struct {
	AcademicPeriodID  *int       `json:"academic_period_id,omitempty"`
	CurriculumLevelID *int       `json:"curriculum_level_id,omitempty"`
	ArchivedAt        *time.Time `json:"archived_at,omitempty"`
	ID                int        `json:"id"`
	Name              string     `json:"name"`
	Section           string     `json:"section"`
	TeacherID         *int       `json:"teacher_id,omitempty"`
	TeacherName       *string    `json:"teacher_name,omitempty"`
	Room              string     `json:"room,omitempty"`
	Schedule          string     `json:"schedule,omitempty"`
	StudentCount      int        `json:"student_count,omitempty"`
	CreatedAt         time.Time  `json:"created_at"`
}

type CreateClassRequest struct {
	AcademicPeriodID  *int   `json:"academic_period_id"`
	CurriculumLevelID *int   `json:"curriculum_level_id"`
	Name              string `json:"name"`
	Section           string `json:"section"`
	TeacherID         *int   `json:"teacher_id,omitempty"`
	Room              string `json:"room,omitempty"`
	Schedule          string `json:"schedule,omitempty"`
}

type ClassDetail struct {
	Class
	Students []UserResponse `json:"students"`
}

type EnrollRequest struct {
	StudentID int `json:"student_id"`
}

// Attendance
type AttendanceRecord struct {
	EnrollmentID int        `json:"enrollment_id,omitempty"`
	UpdatedAt    *time.Time `json:"updated_at,omitempty"`
	ID           int        `json:"id"`
	ClassID      int        `json:"class_id"`
	StudentID    int        `json:"student_id"`
	StudentName  string     `json:"student_name,omitempty"`
	Date         string     `json:"date"`
	Status       string     `json:"status"` // present, absent, late, excused
	Remarks      string     `json:"remarks,omitempty"`
	CreatedAt    time.Time  `json:"created_at"`
}

type AttendanceItem struct {
	EnrollmentID int        `json:"enrollment_id"`
	UpdatedAt    *time.Time `json:"updated_at"`
	StudentID    int        `json:"student_id"`
	Status       string     `json:"status"`
	Remarks      string     `json:"remarks,omitempty"`
}

type SaveAttendanceRequest struct {
	ClassID int              `json:"class_id"`
	Date    string           `json:"date"`
	Records []AttendanceItem `json:"records"`
}

// Grade
type Grade struct {
	ID             int       `json:"id"`
	ClassID        int       `json:"class_id"`
	ClassName      string    `json:"class_name,omitempty"`
	StudentID      int       `json:"student_id"`
	StudentName    string    `json:"student_name,omitempty"`
	AssignmentName string    `json:"assignment_name"`
	Score          float64   `json:"score"`
	MaxScore       float64   `json:"max_score"`
	GradedAt       time.Time `json:"graded_at"`
}

type FeeInvoice struct {
	ID                 int        `json:"id"`
	StudentID          int        `json:"student_id"`
	StudentName        string     `json:"student_name,omitempty"`
	StudentEmail       string     `json:"student_email,omitempty"`
	Title              string     `json:"title"`
	Description        string     `json:"description,omitempty"`
	Amount             float64    `json:"amount"`
	DueDate            string     `json:"due_date,omitempty"`
	Status             string     `json:"status"`
	PaymentReference   string     `json:"payment_reference,omitempty"`
	PaymentSubmittedAt *time.Time `json:"payment_submitted_at,omitempty"`
	CreatedAt          time.Time  `json:"created_at"`
	SemesterID         int        `json:"semester_id,omitempty"`
	SemesterName       string     `json:"semester_name,omitempty"`
}

type CreateFeeInvoiceRequest struct {
	StudentID   int     `json:"student_id"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Amount      float64 `json:"amount"`
	DueDate     string  `json:"due_date"`
	SemesterID  int     `json:"semester_id"`
}

type SubmitFeePaymentRequest struct {
	Reference string `json:"reference"`
}

type VerifyFeePaymentRequest struct {
	Status string `json:"status"`
}

type Semester struct {
	ID       int                `json:"id"`
	Year     int                `json:"year"`
	Term     int                `json:"term"`
	Name     string             `json:"name"`
	IsActive bool               `json:"is_active"`
	Courses  []CurriculumCourse `json:"courses,omitempty"`
}

type CurriculumCourse struct {
	ID            int     `json:"id"`
	SemesterID    int     `json:"semester_id"`
	Code          string  `json:"course_code"`
	Title         string  `json:"title"`
	TheoryHours   int     `json:"theory_hours"`
	LabHours      int     `json:"lab_hours"`
	Credits       float64 `json:"credits"`
	Prerequisite  string  `json:"prerequisite"`
	IsOption      bool    `json:"is_option"`
	AcademicGroup string  `json:"academic_group"`
}

type SaveCurriculumCourseRequest struct {
	SemesterID    int     `json:"semester_id"`
	Code          string  `json:"course_code"`
	Title         string  `json:"title"`
	TheoryHours   int     `json:"theory_hours"`
	LabHours      int     `json:"lab_hours"`
	Credits       float64 `json:"credits"`
	Prerequisite  string  `json:"prerequisite"`
	IsOption      bool    `json:"is_option"`
	AcademicGroup string  `json:"academic_group"`
}
