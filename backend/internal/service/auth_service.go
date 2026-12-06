package service

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"net/mail"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"school-management-backend/internal/config"
	"school-management-backend/internal/models"
	"school-management-backend/internal/repository"
)

const accessTokenLifetime = 15 * time.Minute
const sessionLifetime = 14 * 24 * time.Hour
const passwordCost = 12

var (
	ErrInvalidCredentials = errors.New("invalid email or password")
	ErrTeacherPending     = errors.New("your teacher account is awaiting administrator approval")
	ErrStudentPending     = errors.New("your student account is awaiting enrollment and administrator approval")
	ErrSignInThrottled    = errors.New("too many sign-in attempts; try again in ten minutes")
	ErrInvalidSignup      = errors.New("invalid registration details")
	ErrEmailUnavailable   = errors.New("password reset email is unavailable")
	ErrInvalidPassword    = errors.New("password must contain at least 12 characters and at most 72 bytes")
	ErrInvalidGoogle      = errors.New("could not verify the Google account")
)

// Compare unknown accounts at the same bcrypt cost as real accounts.
const dummyPasswordHash = "$2a$12$0TK8qr2tDmCpLwjH/3DVuOCVYOlmXjlMEmE/QQrRS5W8NI6iDNw12"

type AuthService struct {
	userRepo *repository.UserRepository
	cfg      *config.Config
	google   *googleTokenVerifier
}

type AuthResult struct {
	models.LoginResponse
	PendingApproval bool      `json:"pending_approval,omitempty"`
	PendingRole     string    `json:"pending_role,omitempty"`
	RefreshToken    string    `json:"-"`
	RefreshExpiry   time.Time `json:"-"`
}

func NewAuthService(userRepo *repository.UserRepository, cfg *config.Config) *AuthService {
	return &AuthService{
		userRepo: userRepo,
		cfg:      cfg,
		google:   newGoogleTokenVerifier(cfg.GoogleClientID),
	}
}

func (s *AuthService) SecureCookies() bool {
	return !s.cfg.InsecureCookies
}

func normalizeEmail(value string) (string, bool) {
	email := strings.ToLower(strings.TrimSpace(value))
	addr, err := mail.ParseAddress(email)
	return email, err == nil && len(email) <= 150 && addr.Address == email
}

func (s *AuthService) BootstrapAdmin(ctx context.Context) error {
	exists, err := s.userRepo.HasActiveAdmin(ctx)
	if err != nil || exists {
		return err
	}
	email, valid := normalizeEmail(s.cfg.BootstrapAdminEmail)
	name := s.cfg.BootstrapAdminName
	if !valid || name == "" || utf8.RuneCountInString(name) > 100 || s.cfg.BootstrapAdminPassword == "" {
		return errors.New("set valid BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_PASSWORD to create the first administrator")
	}
	hash, err := s.HashPassword(s.cfg.BootstrapAdminPassword)
	if err != nil {
		return fmt.Errorf("invalid BOOTSTRAP_ADMIN_PASSWORD: %w", err)
	}
	if err := s.userRepo.AddInitialAdmin(ctx, name, email, hash); err != nil {
		return fmt.Errorf("could not create the first administrator: %w", err)
	}
	return nil
}

func (s *AuthService) Login(ctx context.Context, rawEmail, password string) (*AuthResult, error) {
	email, ok := normalizeEmail(rawEmail)
	if !ok || len(password) == 0 || len(password) > 72 {
		return nil, ErrInvalidCredentials
	}
	user, err := s.userRepo.AuthAccountByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	hash := dummyPasswordHash
	if user != nil && user.ArchivedAt == nil {
		allowed, err := s.userRepo.RecordSignInAttempt(ctx, user.ID)
		if err != nil {
			return nil, err
		}
		if !allowed {
			return nil, ErrSignInThrottled
		}
		if strings.HasPrefix(user.PasswordHash, "$2") {
			hash = user.PasswordHash
		}
	}
	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)); err != nil || user == nil || hash != user.PasswordHash {
		return nil, ErrInvalidCredentials
	}
	if user.TeacherRequestedAt != nil && user.ArchivedAt == nil {
		return nil, ErrTeacherPending
	}
	if user.StudentRequestedAt != nil && user.ArchivedAt == nil {
		return nil, ErrStudentPending
	}
	if !user.Active || user.ArchivedAt != nil {
		return nil, ErrInvalidCredentials
	}
	return s.issueSession(ctx, user)
}

func (s *AuthService) Register(ctx context.Context, req models.CreateUserRequest) (*AuthResult, error) {
	email, ok := normalizeEmail(req.Email)
	if !ok {
		return nil, fmt.Errorf("%w: enter a valid email address", ErrInvalidSignup)
	}
	user, err := registrationAccount(req.Name, email, req.Role, req.Phone)
	if err != nil {
		return nil, err
	}
	user.PasswordHash, err = s.HashPassword(req.Password)
	if err != nil {
		return nil, err
	}
	if err := s.userRepo.CreateAuthAccount(ctx, user); err != nil {
		return nil, err
	}
	return pendingRegistration(user), nil
}

func registrationAccount(name, email, requestedRole, phone string) (*repository.AuthAccount, error) {
	name, phone = strings.TrimSpace(name), strings.TrimSpace(phone)
	role := strings.TrimSpace(strings.ToLower(requestedRole))
	if name == "" || utf8.RuneCountInString(name) > 100 || utf8.RuneCountInString(phone) > 30 {
		return nil, fmt.Errorf("%w: enter a name and a valid phone number", ErrInvalidSignup)
	}
	if role != "" && role != models.RoleStudent && role != models.RoleTeacher {
		return nil, fmt.Errorf("%w: select Student or Teacher", ErrInvalidSignup)
	}
	user := &repository.AuthAccount{
		User: models.User{Name: name, Email: email, Role: models.RoleStudent, Phone: phone},
	}
	now := time.Now()
	if role == models.RoleTeacher {
		user.TeacherRequestedAt = &now
	} else {
		user.StudentRequestedAt = &now
	}
	return user, nil
}

func pendingRegistration(account *repository.AuthAccount) *AuthResult {
	role := models.RoleStudent
	if account.TeacherRequestedAt != nil {
		role = models.RoleTeacher
	}
	return &AuthResult{PendingApproval: true, PendingRole: role}
}
func (s *AuthService) issueSession(ctx context.Context, user *repository.AuthAccount) (*AuthResult, error) {
	sessionID, err := opaqueToken()
	if err != nil {
		return nil, err
	}
	refresh, err := opaqueToken()
	if err != nil {
		return nil, err
	}
	expiry := time.Now().Add(sessionLifetime)
	token, err := s.generateToken(&user.User, sessionID)
	if err != nil {
		return nil, err
	}
	if err := s.userRepo.CreateSession(ctx, user, sessionID, tokenHash(refresh), expiry); err != nil {
		return nil, err
	}
	return authResult(user, token, refresh, expiry), nil
}

func (s *AuthService) Refresh(ctx context.Context, token string) (*AuthResult, error) {
	if len(token) != base64.RawURLEncoding.EncodedLen(32) {
		return nil, repository.ErrAuthSession
	}
	refresh, err := opaqueToken()
	if err != nil {
		return nil, err
	}
	user, sessionID, expiry, err := s.userRepo.RotateSession(ctx, tokenHash(token), tokenHash(refresh))
	if err != nil {
		return nil, err
	}
	access, err := s.generateToken(&user.User, sessionID)
	if err != nil {
		return nil, err
	}
	return authResult(user, access, refresh, expiry), nil
}

func (s *AuthService) Logout(ctx context.Context, token string) error {
	return s.userRepo.RevokeSession(ctx, tokenHash(token))
}

func authResult(user *repository.AuthAccount, token, refresh string, expiry time.Time) *AuthResult {
	return &AuthResult{
		LoginResponse: models.LoginResponse{Token: token, User: user.ToResponse()},
		RefreshToken:  refresh,
		RefreshExpiry: expiry,
	}
}

func (s *AuthService) generateToken(user *models.User, sessionID string) (string, error) {
	now := time.Now()
	claims := models.JWTClaims{
		UserID: user.ID,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        sessionID,
			Subject:   strconv.Itoa(user.ID),
			ExpiresAt: jwt.NewNumericDate(now.Add(accessTokenLifetime)),
			IssuedAt:  jwt.NewNumericDate(now),
			NotBefore: jwt.NewNumericDate(now),
			Issuer:    models.SessionTokenIssuer,
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(s.cfg.JWTSecret))
}

func opaqueToken() (string, error) {
	var raw [32]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(raw[:]), nil
}

func tokenHash(token string) string {
	hash := sha256.Sum256([]byte(token))
	return hex.EncodeToString(hash[:])
}

func validPassword(password string) bool {
	return len(password) <= 72 && utf8.RuneCountInString(password) >= 12
}

func (s *AuthService) HashPassword(password string) (string, error) {
	if !validPassword(password) {
		return "", ErrInvalidPassword
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), passwordCost)
	return string(hash), err
}

func (s *AuthService) resetCodeHash(userID int, email, code string) string {
	mac := hmac.New(sha256.New, []byte(s.cfg.JWTSecret))
	mac.Write([]byte(fmt.Sprintf("school-reset:%d:%s:%s", userID, email, code)))
	return hex.EncodeToString(mac.Sum(nil))
}

func (s *AuthService) ForgotPassword(ctx context.Context, rawEmail string) error {
	email, ok := normalizeEmail(rawEmail)
	if !ok {
		return fmt.Errorf("%w: enter a valid email address", ErrInvalidSignup)
	}
	if s.cfg.SMTPUser == "" || s.cfg.SMTPPass == "" {
		return ErrEmailUnavailable
	}
	user, err := s.userRepo.AuthAccountByEmail(ctx, email)
	if err != nil || user == nil || !user.Active || user.ArchivedAt != nil {
		return err
	}
	number, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return err
	}
	code := fmt.Sprintf("%06d", number.Int64())
	hash := s.resetCodeHash(user.ID, email, code)

	saved, err := s.userRepo.SaveResetCode(ctx, user.ID, email, hash)
	if err != nil || !saved {
		return err
	}
	if err := s.sendResetEmail(ctx, user.Email, code); err != nil {
		cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), 3*time.Second)
		defer cancel()
		return errors.Join(ErrEmailUnavailable, s.userRepo.InvalidateResetCode(cleanup, user.ID, hash))
	}
	return nil
}

func (s *AuthService) ResetPassword(ctx context.Context, rawEmail, otp, newPassword string) error {
	if !validPassword(newPassword) {
		return ErrInvalidPassword
	}
	email, ok := normalizeEmail(rawEmail)
	if !ok || len(otp) != 6 || strings.Trim(otp, "0123456789") != "" {
		return repository.ErrResetCode
	}
	user, err := s.userRepo.AuthAccountByEmail(ctx, email)
	if err != nil {
		return err
	}
	if user == nil {
		return repository.ErrResetCode
	}
	return s.userRepo.ChangePasswordWithCode(ctx, user.ID, email, s.resetCodeHash(user.ID, email, otp), func() (string, error) {
		return s.HashPassword(newPassword)
	})
}
