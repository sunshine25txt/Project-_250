package service

import (
	"context"
	"errors"
	"strings"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type ClassService struct {
	classRepo *repository.ClassRepository
	userRepo  *repository.UserRepository
}

func NewClassService(classRepo *repository.ClassRepository, userRepo *repository.UserRepository) *ClassService {
	return &ClassService{
		classRepo: classRepo,
		userRepo:  userRepo,
	}
}

func (s *ClassService) ListClasses(ctx context.Context, teacherID *int, studentID *int) ([]models.Class, error) {
	return s.classRepo.List(ctx, teacherID, studentID)
}

func (s *ClassService) GetClassDetails(ctx context.Context, id int) (*models.ClassDetail, error) {
	class, err := s.classRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if class == nil {
		return nil, errors.New("class not found")
	}

	students, err := s.classRepo.GetEnrolledStudents(ctx, id)
	if err != nil {
		return nil, err
	}

	return &models.ClassDetail{
		Class:    *class,
		Students: students,
	}, nil
}

func (s *ClassService) CreateClass(ctx context.Context, req models.CreateClassRequest) (*models.Class, error) {
	req.Name = strings.TrimSpace(req.Name)
	req.Section = strings.TrimSpace(req.Section)
	if req.Name == "" || req.Section == "" {
		return nil, errors.New("class name and section are required")
	}

	if req.TeacherID != nil {
		teacher, err := s.userRepo.GetByID(ctx, *req.TeacherID)
		if err != nil {
			return nil, err
		}
		if teacher == nil || teacher.Role != models.RoleTeacher {
			return nil, errors.New("selected teacher does not exist or is not a teacher")
		}
	}

	class := &models.Class{
		Name:      req.Name,
		Section:   req.Section,
		TeacherID: req.TeacherID,
		Room:      req.Room,
		Schedule:  req.Schedule,
	}

	if err := s.classRepo.Create(ctx, class); err != nil {
		return nil, err
	}

	return s.classRepo.GetByID(ctx, class.ID)
}

func (s *ClassService) DeleteClass(ctx context.Context, id int) error {
	return s.classRepo.Delete(ctx, id)
}

func (s *ClassService) EnrollStudent(ctx context.Context, classID, studentID int) error {
	student, err := s.userRepo.GetByID(ctx, studentID)
	if err != nil {
		return err
	}
	if student == nil || student.Role != models.RoleStudent {
		return errors.New("user is not a valid student")
	}

	return s.classRepo.EnrollStudent(ctx, classID, studentID)
}

func (s *ClassService) RemoveStudent(ctx context.Context, classID, studentID int) error {
	return s.classRepo.RemoveStudent(ctx, classID, studentID)
}
