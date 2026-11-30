package service

import (
	"context"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type StatsService struct {
	userRepo         *repository.UserRepository
	classRepo        *repository.ClassRepository
	attendanceRepo   *repository.AttendanceRepository
	gradeRepo        *repository.GradeRepository
	announcementRepo *repository.AnnouncementRepository
}

func NewStatsService(
	userRepo *repository.UserRepository,
	classRepo *repository.ClassRepository,
	attendanceRepo *repository.AttendanceRepository,
	gradeRepo *repository.GradeRepository,
	announcementRepo *repository.AnnouncementRepository,
) *StatsService {
	return &StatsService{
		userRepo:         userRepo,
		classRepo:        classRepo,
		attendanceRepo:   attendanceRepo,
		gradeRepo:        gradeRepo,
		announcementRepo: announcementRepo,
	}
}

func (s *StatsService) GetDashboardStats(ctx context.Context) (*models.DashboardStats, error) {
	totalStudents, err := s.userRepo.CountByRole(ctx, models.RoleStudent)
	if err != nil {
		return nil, err
	}

	totalTeachers, err := s.userRepo.CountByRole(ctx, models.RoleTeacher)
	if err != nil {
		return nil, err
	}

	totalClasses, err := s.classRepo.Count(ctx)
	if err != nil {
		return nil, err
	}

	rate, err := s.attendanceRepo.GetOverallAttendanceRate(ctx)
	if err != nil {
		return nil, err
	}

	recentGrades, err := s.gradeRepo.GetRecentGrades(ctx, 5)
	if err != nil {
		return nil, err
	}

	announcements, err := s.announcementRepo.List(ctx, 5)
	if err != nil {
		return nil, err
	}

	return &models.DashboardStats{
		TotalStudents:  totalStudents,
		TotalTeachers:  totalTeachers,
		TotalClasses:   totalClasses,
		AttendanceRate: rate,
		RecentGrades:   recentGrades,
		Announcements:  announcements,
	}, nil
}
