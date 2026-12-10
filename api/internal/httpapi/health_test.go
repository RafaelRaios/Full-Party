package httpapi_test

import (
	"encoding/json"
	"errors"
	"net/http"
	"testing"
)

func TestGetHealthzOK(t *testing.T) {
	h := newHandler(t, devConfig(), &fakeRepo{})
	rec := do(h, http.MethodGet, "/healthz", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["status"] != "ok" || body["database"] != "up" || body["app"] != "Roll Party" {
		t.Fatalf("unexpected body %#v", body)
	}
}

func TestGetHealthzDatabaseDown(t *testing.T) {
	h := newHandler(t, devConfig(), &fakeRepo{pingErr: errors.New("boom")})
	rec := do(h, http.MethodGet, "/healthz", "", nil)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status %d", rec.Code)
	}
	var body map[string]string
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	if body["status"] != "degraded" || body["database"] != "down" {
		t.Fatalf("unexpected body %#v", body)
	}
}

func TestOriginRules(t *testing.T) {
	cases := []struct {
		name   string
		origin string
		want   int
	}{
		{"foreign origin", "https://evil.example", http.StatusForbidden},
		{"missing origin", "", http.StatusForbidden},
		{"web origin", "http://127.0.0.1:5173", http.StatusMethodNotAllowed},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			h := newHandler(t, devConfig(), &fakeRepo{})
			rec := do(h, http.MethodPost, "/healthz", tc.origin, nil)
			if rec.Code != tc.want {
				t.Fatalf("status %d, want %d", rec.Code, tc.want)
			}
		})
	}
}

func TestCORSOnlyInDevelopment(t *testing.T) {
	dev := do(newHandler(t, devConfig(), &fakeRepo{}), http.MethodGet, "/healthz", "", nil)
	if dev.Header().Get("Access-Control-Allow-Origin") != "http://127.0.0.1:5173" {
		t.Fatal("expected CORS header in development")
	}

	cfg := devConfig()
	cfg.Production = true
	prod := do(newHandler(t, cfg, &fakeRepo{}), http.MethodGet, "/healthz", "", nil)
	if got := prod.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("unexpected CORS header in production: %q", got)
	}
}

func TestPreflightInDevelopment(t *testing.T) {
	rec := do(newHandler(t, devConfig(), &fakeRepo{}), http.MethodOptions, "/signup", "http://127.0.0.1:5173", nil)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("status %d", rec.Code)
	}
}
