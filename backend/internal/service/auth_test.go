package service

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"errors"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"school-management-backend/internal/models"
)

func TestPublicRegistrationRoleDefaults(t *testing.T) {
	student, err := registrationAccount("Student", "student@example.test", "", "")
	if err != nil || student.Role != models.RoleStudent || student.Active || student.StudentRequestedAt == nil || student.TeacherRequestedAt != nil {
		t.Fatal("student registration must require enrollment and administrator approval")
	}
	applicant, err := registrationAccount("Teacher", "teacher@example.test", " Teacher ", "")
	if err != nil || applicant.Role != models.RoleStudent || applicant.Active || applicant.TeacherRequestedAt == nil {
		t.Fatal("teacher registration must create an inactive application")
	}
	if _, err := registrationAccount("Admin", "admin@example.test", "admin", ""); !errors.Is(err, ErrInvalidSignup) {
		t.Fatal("public registration must reject the administrator role")
	}
}

func TestGoogleSignInTokenValidation(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	verifier := newGoogleTokenVerifier("authorized-client")
	verifier.keys = map[string]*rsa.PublicKey{"test": &key.PublicKey}
	verifier.expires = time.Now().Add(time.Minute)
	now := time.Now()
	claims := googleClaims{
		Email: "staff@school.example", EmailVerified: true, HostedDomain: "school.example",
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer: "https://accounts.google.com", Subject: "verified-school-identity",
			Audience: jwt.ClaimStrings{"authorized-client"}, IssuedAt: jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute)),
		},
	}
	verify := func(claims googleClaims) (*googleClaims, error) {
		t.Helper()
		token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
		token.Header["kid"] = "test"
		raw, err := token.SignedString(key)
		if err != nil {
			t.Fatal(err)
		}
		return verifier.verify(context.Background(), raw)
	}
	identity, err := verify(claims)
	if err != nil || identity.Subject != claims.Subject {
		t.Fatalf("expected verified school identity, got %v", err)
	}
	claims.Audience = jwt.ClaimStrings{"another-client"}
	if _, err := verify(claims); !errors.Is(err, ErrInvalidGoogle) {
		t.Fatal("Google tokens issued for another application must be rejected")
	}
	claims.Audience = jwt.ClaimStrings{"authorized-client"}
	claims.EmailVerified = false
	if _, err := verify(claims); !errors.Is(err, ErrInvalidGoogle) {
		t.Fatal("Google accounts with unverified email must be rejected")
	}
}
