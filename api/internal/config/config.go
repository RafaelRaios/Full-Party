package config

import (
	"fmt"
	"os"
	"strings"
)

type Config struct {
	AppName              string
	HTTPAddr             string
	DatabaseURL          string
	DatabaseURLUnpooled  string
	TestDatabaseURL      string
	WebOrigin            string
	EmailProvider        string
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
	}
	if cfg.DatabaseURL == "" {
		return Config{}, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.EmailProvider != "log" && cfg.EmailProvider != "resend" {
		return Config{}, fmt.Errorf("EMAIL_PROVIDER must be log or resend")
	}
	return cfg, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
