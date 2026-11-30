package service

import (
	"context"
	"errors"
	"strings"

	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

type AnnouncementService struct {
	announcementRepo *repository.AnnouncementRepository
}

func NewAnnouncementService(announcementRepo *repository.AnnouncementRepository) *AnnouncementService {
	return &AnnouncementService{announcementRepo: announcementRepo}
}

func (s *AnnouncementService) ListAnnouncements(ctx context.Context, limit int) ([]models.Announcement, error) {
	return s.announcementRepo.List(ctx, limit)
}

func (s *AnnouncementService) CreateAnnouncement(ctx context.Context, authorID int, req models.CreateAnnouncementRequest) (*models.Announcement, error) {
	req.Title = strings.TrimSpace(req.Title)
	req.Content = strings.TrimSpace(req.Content)
	if req.Title == "" || req.Content == "" {
		return nil, errors.New("title and content are required")
	}
	if req.Category == "" {
		req.Category = "General"
	}

	a := &models.Announcement{
		Title:    req.Title,
		Content:  req.Content,
		Category: req.Category,
		AuthorID: &authorID,
	}

	if err := s.announcementRepo.Create(ctx, a); err != nil {
		return nil, err
	}

	return a, nil
}

func (s *AnnouncementService) DeleteAnnouncement(ctx context.Context, id int) error {
	return s.announcementRepo.Delete(ctx, id)
}
