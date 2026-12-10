// Package config loads the API configuration from environment variables.
package config

import (
	"errors"
	"fmt"
	"os"
	"strings"
)

type Config struct {
	AppName             string
	HTTPAddr            string
	DatabaseURL         string
	DatabaseURLUnpooled string
	TestDatabaseURL     string
	WebOrigin           string
	EmailProvider       string
	// Production is true on Cloud Run, detected by the K_SERVICE variable it sets.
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
		Production:          os.Getenv("K_SERVICE") != "",
	}
	if port := os.Getenv("PORT"); port != "" && os.Getenv("HTTP_ADDR") == "" {
		cfg.HTTPAddr = ":" + port // Cloud Run sets PORT.
	}
	if cfg.DatabaseURL == "" {
		return Config{}, errors.New("DATABASE_URL is required")
	}
	if cfg.EmailProvider != "log" && cfg.EmailProvider != "resend" {
		return Config{}, fmt.Errorf("EMAIL_PROVIDER must be log or resend, got %q", cfg.EmailProvider)
	}
	if cfg.Production {
		if cfg.WebOrigin == "" {
			return Config{}, errors.New("WEB_ORIGIN is required in production")
		}
		if cfg.EmailProvider == "log" {
			return Config{}, errors.New("EMAIL_PROVIDER=log is not allowed in production")
		}
	}
	return cfg, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
