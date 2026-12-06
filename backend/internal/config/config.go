package config

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net"
	"net/url"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Port                   string
	DatabaseURL            string
	JWTSecret              string
	AllowedOrigins         []string
	InsecureCookies        bool
	BootstrapAdminEmail    string
	BootstrapAdminPassword string
	BootstrapAdminName     string
	SMTPHost               string
	SMTPPort               string
	SMTPUser               string
	SMTPPass               string
	SMTPFrom               string
	GoogleClientID         string
	AllowedEmailDomain     string
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func Load() *Config {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" && os.Getenv("DB_HOST") != "" && os.Getenv("DB_PASSWORD") != "" {
		u := url.URL{
			Scheme: "postgres",
			User:   url.UserPassword(env("DB_USER", "postgres"), os.Getenv("DB_PASSWORD")),
			Host:   net.JoinHostPort(os.Getenv("DB_HOST"), env("DB_PORT", "5432")),
			Path:   "/" + env("DB_NAME", "school_db"),
		}
		u.RawQuery = url.Values{"sslmode": {env("DB_SSLMODE", "require")}}.Encode()
		dbURL = u.String()
	}

	var origins []string
	for _, value := range strings.Split(os.Getenv("ALLOWED_ORIGINS"), ",") {
		if value := strings.TrimSpace(value); value != "" {
			origins = append(origins, value)
		}
	}
	insecure, _ := strconv.ParseBool(os.Getenv("AUTH_COOKIE_INSECURE"))

	smtpUser := strings.TrimSpace(os.Getenv("SMTP_USER"))
	return &Config{
		Port:                   env("PORT", "8080"),
		DatabaseURL:            dbURL,
		JWTSecret:              os.Getenv("JWT_SECRET"),
		AllowedOrigins:         origins,
		InsecureCookies:        insecure,
		BootstrapAdminEmail:    strings.TrimSpace(os.Getenv("BOOTSTRAP_ADMIN_EMAIL")),
		BootstrapAdminPassword: os.Getenv("BOOTSTRAP_ADMIN_PASSWORD"),
		BootstrapAdminName:     strings.TrimSpace(os.Getenv("BOOTSTRAP_ADMIN_NAME")),
		SMTPHost:               env("SMTP_HOST", "smtp.gmail.com"),
		SMTPPort:               env("SMTP_PORT", "587"),
		SMTPUser:               smtpUser,
		SMTPPass:               os.Getenv("SMTP_PASS"),
		SMTPFrom:               strings.TrimSpace(env("SMTP_FROM", smtpUser)),
		GoogleClientID:         strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		AllowedEmailDomain:     strings.TrimSpace(strings.ToLower(os.Getenv("ALLOWED_EMAIL_DOMAIN"))),
	}
}

func (c *Config) Validate() error {
	if c.DatabaseURL == "" {
		return errors.New("set DATABASE_URL or configure DB_HOST and DB_PASSWORD")
	}
	if len(strings.TrimSpace(c.JWTSecret)) < 32 {
		return errors.New("JWT_SECRET must contain at least 32 bytes of secret material")
	}
	// Reject the two previously published development signing keys.
	hash := sha256.Sum256([]byte(c.JWTSecret))
	switch hex.EncodeToString(hash[:]) {
	case "9cd1ad17f0c4574c48883477bfda438751b195b3c20d9c11b49d4a94fc8129f3",
		"dc5cfdbcceac99ac9379247aceeb43db2ee68b401cb52f9424ce0744d54a8d0b":
		return errors.New("replace the legacy development JWT_SECRET with a new secret")
	}
	for _, origin := range c.AllowedOrigins {
		u, err := url.Parse(origin)
		if err != nil || u.User != nil || u.Hostname() == "" || u.Scheme != "https" && u.Scheme != "http" ||
			u.Path != "" || u.RawQuery != "" || u.Fragment != "" || strings.Contains(origin, "*") {
			return errors.New("ALLOWED_ORIGINS must contain exact origins without paths")
		}
	}
	return nil
}
