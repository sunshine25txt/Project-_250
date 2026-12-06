package service

import (
	"context"
	"crypto/rsa"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"school-management-backend/internal/models"
)

const googleCertificates = "https://www.googleapis.com/oauth2/v1/certs"

type googleClaims struct {
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	HostedDomain  string `json:"hd"`
	Name          string `json:"name"`
	jwt.RegisteredClaims
}

type googleTokenVerifier struct {
	audience string
	client   *http.Client
	mu       sync.Mutex
	keys     map[string]*rsa.PublicKey
	expires  time.Time
}

func newGoogleTokenVerifier(audience string) *googleTokenVerifier {
	return &googleTokenVerifier{audience: audience, client: &http.Client{Timeout: 5 * time.Second}}
}

func (v *googleTokenVerifier) verify(ctx context.Context, token string) (*googleClaims, error) {
	if v.audience == "" || token == "" || len(token) > 8192 {
		return nil, ErrInvalidGoogle
	}
	claims := &googleClaims{}
	_, err := jwt.ParseWithClaims(token, claims, func(token *jwt.Token) (any, error) {
		kid, _ := token.Header["kid"].(string)
		if kid == "" {
			return nil, ErrInvalidGoogle
		}
		return v.key(ctx, kid)
	}, jwt.WithValidMethods([]string{jwt.SigningMethodRS256.Alg()}), jwt.WithAudience(v.audience),
		jwt.WithExpirationRequired(), jwt.WithIssuedAt())
	if err != nil || claims.Subject == "" || !claims.EmailVerified ||
		(claims.Issuer != "https://accounts.google.com" && claims.Issuer != "accounts.google.com") {
		return nil, ErrInvalidGoogle
	}
	return claims, nil
}

func (v *googleTokenVerifier) key(ctx context.Context, id string) (*rsa.PublicKey, error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if time.Now().After(v.expires) {
		if err := v.loadKeys(ctx); err != nil {
			return nil, err
		}
	}
	key := v.keys[id]
	if key == nil {
		return nil, ErrInvalidGoogle
	}
	return key, nil
}

func (v *googleTokenVerifier) loadKeys(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, googleCertificates, nil)
	if err != nil {
		return err
	}
	res, err := v.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return ErrInvalidGoogle
	}
	var certs map[string]string
	if err := json.NewDecoder(io.LimitReader(res.Body, 65_536)).Decode(&certs); err != nil {
		return err
	}
	keys := make(map[string]*rsa.PublicKey, len(certs))
	for id, pem := range certs {
		key, err := jwt.ParseRSAPublicKeyFromPEM([]byte(pem))
		if err != nil {
			return err
		}
		keys[id] = key
	}
	cacheTTL := 5 * time.Minute
	for _, directive := range strings.Split(res.Header.Get("Cache-Control"), ",") {
		value, found := strings.CutPrefix(strings.TrimSpace(directive), "max-age=")
		if found {
			if seconds, err := strconv.Atoi(value); err == nil && seconds > 0 {
				cacheTTL = time.Duration(min(seconds, 21_600)) * time.Second
			}
		}
	}
	v.keys, v.expires = keys, time.Now().Add(cacheTTL)
	return nil
}

func (s *AuthService) GoogleLogin(ctx context.Context, req models.GoogleAuthRequest) (*AuthResult, error) {
	claims, err := s.google.verify(ctx, req.IDToken)
	if err != nil {
		return nil, err
	}
	email, valid := normalizeEmail(claims.Email)
	if !valid {
		return nil, ErrInvalidGoogle
	}
	domain := strings.ToLower(claims.HostedDomain)
	if s.cfg.AllowedEmailDomain != "" && domain != s.cfg.AllowedEmailDomain {
		return nil, ErrInvalidGoogle
	}

	user, err := s.userRepo.AuthAccountByGoogle(ctx, claims.Subject)
	if err != nil {
		return nil, err
	}
	if user != nil {
		if user.TeacherRequestedAt != nil && user.ArchivedAt == nil {
			return nil, ErrTeacherPending
		}
		if user.StudentRequestedAt != nil && user.ArchivedAt == nil {
			return nil, ErrStudentPending
		}
		if !user.Active || user.ArchivedAt != nil {
			return nil, ErrInvalidGoogle
		}
		return s.issueSession(ctx, user)
	}

	// Only an authoritative Google mailbox can claim an email that is new to this sign-in method.
	if domain == "" && !strings.HasSuffix(email, "@gmail.com") {
		return nil, ErrInvalidGoogle
	}
	user, err = s.userRepo.AuthAccountByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	if user != nil {
		if user.TeacherRequestedAt != nil && user.ArchivedAt == nil {
			return nil, ErrTeacherPending
		}
		if user.StudentRequestedAt != nil && user.ArchivedAt == nil {
			return nil, ErrStudentPending
		}
		if !user.Active || user.ArchivedAt != nil || user.GoogleSubject != "" {
			return nil, ErrInvalidGoogle
		}
		if user.Role == models.RoleAdmin {
			return nil, fmt.Errorf("%w: sign in with the administrator email and password", ErrInvalidGoogle)
		}
		if err := s.userRepo.BindGoogleAccount(ctx, user, claims.Subject); err != nil {
			return nil, err
		}
		return s.issueSession(ctx, user)
	}

	name := strings.TrimSpace(claims.Name)
	if name == "" {
		name, _, _ = strings.Cut(email, "@")
	}
	if req.Role == "" {
		return &AuthResult{LoginResponse: models.LoginResponse{
			NeedsRegistration: true,
			GoogleProfile:     &models.GoogleProfile{Name: name, Email: email},
		}}, nil
	}
	if strings.TrimSpace(req.Name) != "" {
		name = req.Name
	}
	user, err = registrationAccount(name, email, req.Role, req.Phone)
	if err != nil {
		return nil, err
	}
	user.PasswordHash, user.GoogleSubject = "!", claims.Subject
	if err := s.userRepo.CreateAuthAccount(ctx, user); err != nil {
		return nil, err
	}
	return pendingRegistration(user), nil
}
