package service

import (
	"context"
	"errors"
	"time"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type AttendanceService struct {
	attendanceRepo *repository.AttendanceRepository
	classRepo      *repository.ClassRepository
}

func NewAttendanceService(attendanceRepo *repository.AttendanceRepository, classRepo *repository.ClassRepository) *AttendanceService {
	return &AttendanceService{
		attendanceRepo: attendanceRepo,
		classRepo:      classRepo,
	}
}

func (s *AttendanceService) GetClassAttendance(ctx context.Context, classID int, date string) ([]models.AttendanceRecord, error) {
	if date == "" {
		date = time.Now().Format("2006-01-02")
	}

	records, err := s.attendanceRepo.FindByClassAndDate(ctx, classID, date)
	if err != nil {
		return nil, err
	}

	// If no records exist yet for this date, load enrolled students with default unassigned/absent
	if len(records) == 0 {
		students, err := s.classRepo.GetEnrolledStudents(ctx, classID)
		if err != nil {
			return nil, err
		}
		for _, st := range students {
			records = append(records, models.AttendanceRecord{
				ClassID:     classID,
				StudentID:   st.ID,
				StudentName: st.Name,
				Date:        date,
				Status:      "present", // default to present for quick marking
				Remarks:     "",
			})
		}
	}

	return records, nil
}

func (s *AttendanceService) SaveAttendance(ctx context.Context, req models.SaveAttendanceRequest) error {
	if req.ClassID <= 0 {
		return errors.New("valid class_id is required")
	}
	if req.Date == "" {
		return errors.New("date is required (YYYY-MM-DD)")
	}
	if len(req.Records) == 0 {
		return errors.New("at least one attendance record is required")
	}

	// Validate status values
	for _, r := range req.Records {
		if r.Status != "present" && r.Status != "absent" && r.Status != "late" && r.Status != "excused" {
			return errors.New("invalid status: must be present, absent, late, or excused")
		}
	}

	return s.attendanceRepo.UpsertBatch(ctx, req.ClassID, req.Date, req.Records)
}

func (s *AttendanceService) GetStudentAttendance(ctx context.Context, studentID int) ([]models.AttendanceRecord, error) {
	return s.attendanceRepo.FindByStudent(ctx, studentID)
}
