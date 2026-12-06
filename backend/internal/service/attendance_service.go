package service

import (
	"context"
	"time"
	"unicode/utf8"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type AttendanceService struct {
	attendanceRepo *repository.AttendanceRepository
}

func NewAttendanceService(repo *repository.AttendanceRepository) *AttendanceService {
	return &AttendanceService{attendanceRepo: repo}
}

func (s *AttendanceService) GetClassAttendance(ctx context.Context, id int, date, role string, viewer int) ([]models.AttendanceRecord, error) {
	if date == "" {
		date = time.Now().Format(time.DateOnly)
	}
	if id <= 0 || !validDate(date) {
		return nil, repository.ValidationError("select a class and a valid attendance date")
	}
	return s.attendanceRepo.GetRoster(ctx, id, date, role, viewer)
}

func (s *AttendanceService) SaveAttendance(ctx context.Context, req models.SaveAttendanceRequest, role string, actor int) error {
	if req.ClassID <= 0 || !validDate(req.Date) || len(req.Records) == 0 || len(req.Records) > 5000 {
		return repository.ValidationError("a class, attendance date and full roster are required")
	}
	seen := make(map[int]bool, len(req.Records))
	for _, rec := range req.Records {
		if rec.StudentID <= 0 || rec.EnrollmentID <= 0 || seen[rec.StudentID] {
			return repository.ValidationError("record each enrolled student exactly once")
		}
		seen[rec.StudentID] = true
		switch rec.Status {
		case "present", "absent", "late", "excused":
		default:
			return repository.ValidationError("select an attendance status for each student")
		}
		if utf8.RuneCountInString(rec.Remarks) > 1000 {
			return repository.ValidationError("attendance remarks cannot exceed 1000 characters")
		}
	}
	return s.attendanceRepo.UpsertBatch(ctx, req, role, actor)
}

func (s *AttendanceService) GetStudentAttendance(ctx context.Context, studentID int, role string, viewer int) ([]models.AttendanceRecord, error) {
	return s.attendanceRepo.FindByStudent(ctx, studentID, role, viewer)
}

func validDate(value string) bool {
	date, err := time.Parse(time.DateOnly, value)
	return err == nil && date.Year() >= 1900 && date.Format(time.DateOnly) == value
}
