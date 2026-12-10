package httpapi_test

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/httpapi"
)

const webOrigin = "http://127.0.0.1:5173"

type fakeRepo struct {
	pingErr   error
	createErr error
	created   []domain.Signup
}

func (f *fakeRepo) Ping(context.Context) error { return f.pingErr }

func (f *fakeRepo) ListOpenCities(context.Context) ([]domain.City, error) {
	return []domain.City{
		{Slug: "sao-paulo", Name: "São Paulo", Timezone: "America/Sao_Paulo", Status: "validating"},
		{Slug: "rio-de-janeiro", Name: "Rio de Janeiro", Timezone: "America/Sao_Paulo", Status: "planned"},
	}, nil
}

func (f *fakeRepo) ListProfileQuestions(_ context.Context, stage string) ([]domain.ProfileQuestion, error) {
	if stage != "signup" {
		return nil, nil
	}
	return []domain.ProfileQuestion{
		{
			Key: "board_game_experience", AnswerType: "single",
			Prompt: map[string]string{"pt-BR": "Experiência?", "en-US": "Experience?"},
			Options: []domain.ProfileOption{
				{Value: "beginner", Label: map[string]string{"pt-BR": "Iniciante", "en-US": "Beginner"}},
				{Value: "casual", Label: map[string]string{"pt-BR": "Casual", "en-US": "Casual"}},
			},
		},
		{
			Key: "game_styles", AnswerType: "multi", MaxChoices: 2,
			Prompt: map[string]string{"pt-BR": "Estilos?", "en-US": "Styles?"},
			Options: []domain.ProfileOption{
				{Value: "party", Label: map[string]string{"pt-BR": "Party", "en-US": "Party"}},
				{Value: "strategy", Label: map[string]string{"pt-BR": "Estratégia", "en-US": "Strategy"}},
				{Value: "cards", Label: map[string]string{"pt-BR": "Cartas", "en-US": "Cards"}},
			},
		},
	}, nil
}

func (f *fakeRepo) CreateSignup(_ context.Context, in domain.Signup) (string, error) {
	if f.createErr != nil {
		return "", f.createErr
	}
	f.created = append(f.created, in)
	return "6f1c1c1e-6c55-4f3c-9a3e-2b1f7b0d6a10", nil
}

func devConfig() config.Config {
	return config.Config{AppName: "Roll Party", WebOrigin: webOrigin}
}

func newHandler(t *testing.T, cfg config.Config, repo httpapi.Repository) http.Handler {
	t.Helper()
	today := func() time.Time { return time.Date(2026, 12, 8, 12, 0, 0, 0, time.UTC) }
	return httpapi.New(cfg, repo, slog.New(slog.NewTextHandler(io.Discard, nil))).WithClock(today).Handler()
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
