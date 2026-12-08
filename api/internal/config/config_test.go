package config

import "testing"

func TestLoadRequiresDatabaseURL(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Fatal("expected error")
	}
}

func TestLoadDefaults(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://example")
	t.Setenv("APP_NAME", "")
	t.Setenv("EMAIL_PROVIDER", "")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.AppName != "Roll Party" {
		t.Fatalf("app name %q", cfg.AppName)
	}
	if cfg.EmailProvider != "log" {
		t.Fatalf("email %q", cfg.EmailProvider)
	}
}
