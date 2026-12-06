package service

import (
	"context"
	"errors"
	"math"
	"strings"
	"unicode/utf8"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

var ErrAnnouncementContent = errors.New("Enter a title, message, category and permitted audience (title up to 200, message up to 5000 characters)")

type AnnouncementService struct {
	repo *repository.AnnouncementRepository
}

func NewAnnouncementService(repo *repository.AnnouncementRepository) *AnnouncementService {
	return &AnnouncementService{repo: repo}
}

func (s *AnnouncementService) Classes(ctx context.Context, actor *models.JWTClaims) ([]models.AnnouncementClass, error) {
	return s.repo.Classes(ctx, actor)
}

func (s *AnnouncementService) List(ctx context.Context, actor *models.JWTClaims, limit, offset, id int) ([]models.AnnouncementItem, error) {
	return s.repo.List(ctx, actor, limit, offset, id)
}

func (s *AnnouncementService) Unread(ctx context.Context, actor *models.JWTClaims) (int, error) {
	return s.repo.Unread(ctx, actor)
}

func (s *AnnouncementService) MarkRead(ctx context.Context, actor *models.JWTClaims, id int) error {
	return s.repo.MarkRead(ctx, actor, id)
}

func (s *AnnouncementService) Save(ctx context.Context, actor *models.JWTClaims, id int, item *models.AnnouncementItem) error {
	item.Title = strings.TrimSpace(item.Title)
	item.Content = strings.TrimSpace(item.Content)
	item.Category = strings.TrimSpace(item.Category)
	if item.Category == "" {
		item.Category = "General"
	}
	if item.Audience == "" {
		item.Audience = "all"
		if actor.Role == models.RoleTeacher {
			item.Audience = models.RoleTeacher
		}
	}
	if item.Title == "" || item.Content == "" || utf8.RuneCountInString(item.Title) > 200 ||
		utf8.RuneCountInString(item.Content) > 5000 || utf8.RuneCountInString(item.Category) > 50 {
		return ErrAnnouncementContent
	}
	switch item.Audience {
	case "class":
		if item.ClassID == nil || *item.ClassID <= 0 || *item.ClassID > math.MaxInt32 {
			return repository.ValidationError("Choose a class for this announcement")
		}
	case "all", models.RoleAdmin, models.RoleStudent, models.RoleTeacher:
		if item.ClassID != nil {
			return repository.ValidationError("A class can only be selected for a class announcement")
		}
	default:
		return ErrAnnouncementContent
	}
	if actor.Role == models.RoleTeacher && item.Audience != models.RoleTeacher && item.Audience != "class" {
		return ErrAnnouncementContent
	}
	return s.repo.Save(ctx, actor, id, item)
}

func (s *AnnouncementService) Archive(ctx context.Context, actor *models.JWTClaims, id int) error {
	return s.repo.Archive(ctx, actor, id)
}
