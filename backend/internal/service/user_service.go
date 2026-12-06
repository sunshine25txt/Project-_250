package service

import (
	"context"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type UserService struct {
	userRepo    *repository.UserRepository
	authService *AuthService
}

func NewUserService(userRepo *repository.UserRepository, authService *AuthService) *UserService {
	return &UserService{userRepo: userRepo, authService: authService}
}

func (s *UserService) ListUsers(ctx context.Context, role string, teacherID int, includeArchived bool) ([]models.UserResponse, error) {
	return s.userRepo.ListDirectory(ctx, role, teacherID, includeArchived)
}

func (s *UserService) GetUserByID(ctx context.Context, id int) (*models.UserResponse, error) {
	user, err := s.userRepo.GetDirectoryUser(ctx, id)
	return &user, err
}

func (s *UserService) CreateUser(ctx context.Context, actor int, req models.CreateUserRequest) (*models.UserResponse, error) {
	req.Role = strings.ToLower(strings.TrimSpace(req.Role))
	if req.Role != models.RoleTeacher && req.Role != models.RoleStudent {
		return nil, repository.ValidationError("role must be teacher or student")
	}
	if req.Role == models.RoleStudent && req.ClassID <= 0 {
		return nil, repository.ValidationError("select a class from the active semester")
	}
	if req.Role == models.RoleTeacher && (req.ClassID != 0 || req.AdmissionID != 0) {
		return nil, repository.ValidationError("only student accounts can be enrolled or admitted")
	}
	if err := normalizeDirectoryUpdate(models.UpdateUserRequest{
		Name: &req.Name, Email: &req.Email, Phone: &req.Phone,
		DateOfBirth: &req.DateOfBirth, Gender: &req.Gender, FatherName: &req.FatherName,
		MotherName: &req.MotherName, GuardianPhone: &req.GuardianPhone, Address: &req.Address,
		EnrollmentDetails: req.EnrollmentDetails,
	}); err != nil {
		return nil, err
	}
	hash, err := s.authService.HashPassword(req.Password)
	if err != nil {
		return nil, repository.ValidationError("password must meet the password length requirements")
	}
	req.Section = strings.TrimSpace(req.Section)
	id, err := s.userRepo.CreateDirectoryUser(ctx, actor, req, hash)
	if err != nil {
		return nil, err
	}
	return s.GetUserByID(ctx, id)
}

func normalizeDirectoryUpdate(req models.UpdateUserRequest) error {
	fields := []struct {
		value *string
		label string
		max   int
	}{
		{req.Name, "name", 100}, {req.Email, "email", 150}, {req.Phone, "phone", 30},
		{req.DateOfBirth, "date of birth", 10}, {req.Gender, "gender", 32}, {req.FatherName, "father name", 100},
		{req.MotherName, "mother name", 100}, {req.GuardianPhone, "guardian phone", 30},
		{req.Address, "address", 1000}, {req.AcademicGroup, "academic group", 40},
		{req.RollNumber, "roll number", 30}, {req.OptionalSubject, "optional subject", 120},
	}
	for _, f := range fields {
		if f.value != nil {
			*f.value = strings.TrimSpace(*f.value)
			if utf8.RuneCountInString(*f.value) > f.max {
				return repository.ValidationError(f.label + " is too long")
			}
		}
	}
	if req.Name != nil && *req.Name == "" {
		return repository.ValidationError("name is required")
	}
	if req.Email != nil {
		*req.Email = strings.ToLower(*req.Email)
		address, err := mail.ParseAddress(*req.Email)
		if err != nil || address.Address != *req.Email {
			return repository.ValidationError("enter a valid email address")
		}
	}
	if req.DateOfBirth != nil && *req.DateOfBirth != "" {
		d, err := time.Parse(time.DateOnly, *req.DateOfBirth)
		if err != nil || d.Format(time.DateOnly) != *req.DateOfBirth || d.Year() < 1900 || d.Format(time.DateOnly) > time.Now().Format(time.DateOnly) {
			return repository.ValidationError("enter a valid date of birth")
		}
	}
	if req.ClassID != nil && *req.ClassID <= 0 {
		return repository.ValidationError("select a valid class")
	}
	return nil
}

func (s *UserService) UpdateUser(ctx context.Context, actor, id int, req models.UpdateUserRequest) (*models.UserResponse, error) {
	if err := normalizeDirectoryUpdate(req); err != nil {
		return nil, err
	}
	if err := s.userRepo.UpdateDirectoryUser(ctx, actor, id, req); err != nil {
		return nil, err
	}
	return s.GetUserByID(ctx, id)
}

func (s *UserService) DeleteUser(ctx context.Context, actor, id int) error {
	return s.userRepo.ArchiveDirectoryUser(ctx, actor, id)
}

func (s *UserService) UpdateProfile(ctx context.Context, id int, name, avatarURL string) (*models.UserResponse, error) {
	if err := normalizeDirectoryUpdate(models.UpdateUserRequest{Name: &name}); err != nil {
		return nil, err
	}
	if err := s.userRepo.UpdateProfile(ctx, id, name, avatarURL); err != nil {
		return nil, err
	}
	return s.GetUserByID(ctx, id)
}
