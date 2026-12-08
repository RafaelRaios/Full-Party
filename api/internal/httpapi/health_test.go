package httpapi_test

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
	"github.com/RafaelRaios/Full-Party/api/internal/httpapi"
	"github.com/RafaelRaios/Full-Party/api/internal/store"
	"github.com/RafaelRaios/Full-Party/api/internal/testdb"
)

func TestGetHealthzOK(t *testing.T) {
	ctx := t.Context()
	st, err := store.New(ctx, testdb.URL(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)

	cfg := config.Config{AppName: "Roll Party", WebOrigin: "http://127.0.0.1:5173"}
	h := httpapi.New(cfg, st, slog.New(slog.NewTextHandler(io.Discard, nil))).Handler()
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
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

func TestOriginRejectedOnMutatingRequest(t *testing.T) {
	ctx := t.Context()
	st, err := store.New(ctx, testdb.URL(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)

	cfg := config.Config{AppName: "Roll Party", WebOrigin: "http://127.0.0.1:5173"}
	h := httpapi.New(cfg, st, slog.New(slog.NewTextHandler(io.Discard, nil))).Handler()
	req := httptest.NewRequest(http.MethodPost, "/healthz", nil)
	req.Header.Set("Origin", "https://evil.example")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("status %d", rec.Code)
	}
}
