// Package config loads the API configuration from environment variables.
package config

import (
	"errors"
	"fmt"
	"os"
	"strings"
)

// MinAdminTokenLength keeps the admin token out of reach of guessing.
const MinAdminTokenLength = 32

// Environments, set by APP_ENV. Without APP_ENV, Cloud Run (K_SERVICE set)
// means production and anything else means development.
const (
	EnvDevelopment = "development" // local machine
	EnvDemo        = "demo"        // deployed for show, no real users or e-mail
	EnvProduction  = "production"  // real users
)

type Config struct {
	AppName             string
	HTTPAddr            string
	DatabaseURL         string
	DatabaseURLUnpooled string
	TestDatabaseURL     string
	WebOrigin           string
	EmailProvider       string
	// AdminToken unlocks the /admin endpoints. Empty turns them off.
	AdminToken string
	// Env is development, demo or production (APP_ENV).
	Env string
	// Deployed is true outside the local machine (demo or production): the front
	// end and the API share one address, so WEB_ORIGIN is required and no CORS.
	Deployed bool
	// Production is true only with real users: it also requires real e-mail.
	Production bool
}

func Load() (Config, error) {
	cfg := Config{
		AppName:             envOr("APP_NAME", "Roll Party"),
		HTTPAddr:            envOr("HTTP_ADDR", ":8080"),
		DatabaseURL:         os.Getenv("DATABASE_URL"),
		DatabaseURLUnpooled: os.Getenv("DATABASE_URL_UNPOOLED"),
		TestDatabaseURL:     os.Getenv("TEST_DATABASE_URL"),
		WebOrigin:           strings.TrimRight(os.Getenv("WEB_ORIGIN"), "/"),
		EmailProvider:       envOr("EMAIL_PROVIDER", "log"),
		AdminToken:          strings.TrimSpace(os.Getenv("ADMIN_TOKEN")),
		Env:                 os.Getenv("APP_ENV"),
	}
	if cfg.Env == "" {
		cfg.Env = EnvDevelopment
		if os.Getenv("K_SERVICE") != "" {
			cfg.Env = EnvProduction // Cloud Run sets K_SERVICE.
		}
	}
	switch cfg.Env {
	case EnvDevelopment, EnvDemo, EnvProduction:
	default:
		return Config{}, fmt.Errorf("APP_ENV must be development, demo or production, got %q", cfg.Env)
	}
	cfg.Deployed = cfg.Env != EnvDevelopment
	cfg.Production = cfg.Env == EnvProduction
	if port := os.Getenv("PORT"); port != "" && os.Getenv("HTTP_ADDR") == "" {
		cfg.HTTPAddr = ":" + port // Cloud Run and Render set PORT.
	}
	if cfg.DatabaseURL == "" {
		return Config{}, errors.New("DATABASE_URL is required")
	}
	if cfg.EmailProvider != "log" && cfg.EmailProvider != "resend" {
		return Config{}, fmt.Errorf("EMAIL_PROVIDER must be log or resend, got %q", cfg.EmailProvider)
	}
	if cfg.AdminToken != "" && len(cfg.AdminToken) < MinAdminTokenLength {
		return Config{}, fmt.Errorf("ADMIN_TOKEN must have at least %d characters", MinAdminTokenLength)
	}
	if cfg.Deployed && cfg.WebOrigin == "" {
		return Config{}, fmt.Errorf("WEB_ORIGIN is required in %s", cfg.Env)
	}
	if cfg.Production && cfg.EmailProvider == "log" {
		return Config{}, errors.New("EMAIL_PROVIDER=log is not allowed in production")
	}
	return cfg, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
