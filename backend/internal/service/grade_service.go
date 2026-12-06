package service

import (
	"context"
	"fmt"
	"math"
	"strings"
	"time"
	"unicode/utf8"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type GradeService struct {
	gradeRepo *repository.GradeRepository
}

func NewGradeService(gradeRepo *repository.GradeRepository) *GradeService {
	return &GradeService{gradeRepo: gradeRepo}
}

func (s *GradeService) CreateExam(ctx context.Context, actorID int, req models.CreateExamRequest) (models.Exam, error) {
	req.Name = strings.TrimSpace(req.Name)
	if req.ClassID <= 0 || req.Name == "" || utf8.RuneCountInString(req.Name) > 120 {
		return models.Exam{}, fmt.Errorf("%w: choose a class and enter an examination name (1–120 characters)", repository.ErrExamInput)
	}
	if _, err := time.Parse(time.DateOnly, req.Date); err != nil {
		return models.Exam{}, fmt.Errorf("%w: select a valid examination date", repository.ErrExamInput)
	}
	if len(req.Subjects) == 0 || len(req.Subjects) > 100 {
		return models.Exam{}, fmt.Errorf("%w: include between 1 and 100 subjects", repository.ErrExamInput)
	}

	seen := make(map[int]bool, len(req.Subjects))
	for _, subject := range req.Subjects {
		if subject.SubjectID <= 0 || seen[subject.SubjectID] {
			return models.Exam{}, fmt.Errorf("%w: choose each examination subject once", repository.ErrExamInput)
		}
		if !validScore(subject.MaxScore) || subject.MaxScore <= 0 {
			return models.Exam{}, fmt.Errorf("%w: maximum marks must be between 0.01 and 9999, with up to two decimal places", repository.ErrExamInput)
		}
		seen[subject.SubjectID] = true
	}
	return s.gradeRepo.CreateExam(ctx, actorID, req)
}

func (s *GradeService) SaveMarks(ctx context.Context, actor *models.JWTClaims, examID int, marks []models.ExamMark) error {
	if len(marks) == 0 || len(marks) > 10000 {
		return fmt.Errorf("%w: include between 1 and 10000 marks", repository.ErrExamInput)
	}
	seen := make(map[[2]int]bool, len(marks))
	for _, mark := range marks {
		key := [2]int{mark.StudentID, mark.SubjectID}
		if mark.StudentID <= 0 || mark.SubjectID <= 0 || seen[key] {
			return fmt.Errorf("%w: provide each student and subject combination once", repository.ErrExamInput)
		}
		if mark.Score != nil && !validScore(*mark.Score) {
			return fmt.Errorf("%w: marks must be between 0 and 9999, with up to two decimal places", repository.ErrExamInput)
		}
		seen[key] = true
	}
	return s.gradeRepo.SaveMarks(ctx, actor, examID, marks)
}

func validScore(score float64) bool {
	return score >= 0 && score <= 9999 && math.Abs(score*100-math.Round(score*100)) < 0.000001
}
