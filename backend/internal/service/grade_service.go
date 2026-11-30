package service

import (
	"context"
	"errors"
	"strings"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type GradeService struct {
	gradeRepo *repository.GradeRepository
	classRepo *repository.ClassRepository
	userRepo  *repository.UserRepository
}

func NewGradeService(
	gradeRepo *repository.GradeRepository,
	classRepo *repository.ClassRepository,
	userRepo *repository.UserRepository,
) *GradeService {
	return &GradeService{
		gradeRepo: gradeRepo,
		classRepo: classRepo,
		userRepo:  userRepo,
	}
}

func (s *GradeService) RecordGrade(ctx context.Context, req models.CreateGradeRequest) (*models.Grade, error) {
	req.AssignmentName = strings.TrimSpace(req.AssignmentName)
	if req.AssignmentName == "" {
		return nil, errors.New("assignment name is required")
	}
	if req.ClassID <= 0 || req.StudentID <= 0 {
		return nil, errors.New("class_id and student_id are required")
	}
	if req.Score < 0 {
		return nil, errors.New("score cannot be negative")
	}
	if req.MaxScore <= 0 {
		req.MaxScore = 100.00
	}

	grade := &models.Grade{
		ClassID:        req.ClassID,
		StudentID:      req.StudentID,
		AssignmentName: req.AssignmentName,
		Score:          req.Score,
		MaxScore:       req.MaxScore,
	}

	if err := s.gradeRepo.Create(ctx, grade); err != nil {
		return nil, err
	}

	// Enrich student name & class name
	student, _ := s.userRepo.GetByID(ctx, grade.StudentID)
	if student != nil {
		grade.StudentName = student.Name
	}
	class, _ := s.classRepo.GetByID(ctx, grade.ClassID)
	if class != nil {
		grade.ClassName = class.Name
	}

	return grade, nil
}

func (s *GradeService) GetClassGrades(ctx context.Context, classID int) ([]models.Grade, error) {
	return s.gradeRepo.FindByClass(ctx, classID)
}

func (s *GradeService) GetStudentGrades(ctx context.Context, studentID int) ([]models.Grade, error) {
	return s.gradeRepo.FindByStudent(ctx, studentID)
}

func (s *GradeService) DeleteGrade(ctx context.Context, id int) error {
	return s.gradeRepo.Delete(ctx, id)
}
