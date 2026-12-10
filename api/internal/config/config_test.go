package config

import "testing"

func setBase(t *testing.T) {
	t.Helper()
	t.Setenv("DATABASE_URL", "postgres://example")
	t.Setenv("APP_NAME", "")
	t.Setenv("HTTP_ADDR", "")
	t.Setenv("PORT", "")
	t.Setenv("EMAIL_PROVIDER", "")
	t.Setenv("WEB_ORIGIN", "")
	t.Setenv("K_SERVICE", "")
	t.Setenv("ADMIN_TOKEN", "")
}

func TestAdminTokenIsOptional(t *testing.T) {
	setBase(t)
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.AdminToken != "" {
		t.Fatal("expected no admin token")
	}
}

func TestAdminTokenMustBeLong(t *testing.T) {
	setBase(t)
	t.Setenv("ADMIN_TOKEN", "short")
	if _, err := Load(); err == nil {
		t.Fatal("expected error for a short admin token")
	}
	t.Setenv("ADMIN_TOKEN", "0123456789abcdef0123456789abcdef")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.AdminToken == "" {
		t.Fatal("admin token not loaded")
	}
}

func TestLoadRequiresDatabaseURL(t *testing.T) {
	setBase(t)
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Fatal("expected error")
	}
}

func TestLoadDefaults(t *testing.T) {
	setBase(t)
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.AppName != "Roll Party" || cfg.EmailProvider != "log" || cfg.HTTPAddr != ":8080" {
		t.Fatalf("unexpected defaults %+v", cfg)
	}
	if cfg.Production {
		t.Fatal("expected development without K_SERVICE")
	}
}

func TestLoadRejectsUnknownEmailProvider(t *testing.T) {
	setBase(t)
	t.Setenv("EMAIL_PROVIDER", "smtp")
	if _, err := Load(); err == nil {
		t.Fatal("expected error")
	}
}

func TestProductionRequiresWebOrigin(t *testing.T) {
	setBase(t)
	t.Setenv("K_SERVICE", "api")
	t.Setenv("EMAIL_PROVIDER", "resend")
	if _, err := Load(); err == nil {
		t.Fatal("expected error without WEB_ORIGIN")
	}
}

func TestProductionRejectsLogEmail(t *testing.T) {
	setBase(t)
	t.Setenv("K_SERVICE", "api")
	t.Setenv("WEB_ORIGIN", "https://example.pages.dev")
	if _, err := Load(); err == nil {
		t.Fatal("expected error with EMAIL_PROVIDER=log")
	}
}

func TestProductionUsesPortAndTrimsOrigin(t *testing.T) {
	setBase(t)
	t.Setenv("K_SERVICE", "api")
	t.Setenv("PORT", "9090")
	t.Setenv("EMAIL_PROVIDER", "resend")
	t.Setenv("WEB_ORIGIN", "https://example.pages.dev/")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if !cfg.Production || cfg.HTTPAddr != ":9090" || cfg.WebOrigin != "https://example.pages.dev" {
		t.Fatalf("unexpected config %+v", cfg)
	}
}
