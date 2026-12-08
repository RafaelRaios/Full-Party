package httpapi_test

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
	"github.com/RafaelRaios/Full-Party/api/internal/httpapi"
)

type fakeRepo struct {
	pingErr error
}

func (f *fakeRepo) Ping(context.Context) error { return f.pingErr }

func devConfig() config.Config {
	return config.Config{AppName: "Roll Party", WebOrigin: "http://127.0.0.1:5173"}
}

func newHandler(t *testing.T, cfg config.Config, repo httpapi.Repository) http.Handler {
	t.Helper()
	return httpapi.New(cfg, repo, slog.New(slog.NewTextHandler(io.Discard, nil))).Handler()
}

func do(h http.Handler, method, path, origin string, body *string) *httptest.ResponseRecorder {
	var r io.Reader
	if body != nil {
		r = strings.NewReader(*body)
	}
	req := httptest.NewRequest(method, path, r)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}
