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

	signups      []domain.SignupSummary
	venues       []domain.Venue
	series       []domain.Series
	events       []domain.Event
	seriesErr    error
	eventErr     error
	eventsSince  time.Time
	createdPlans []domain.EventPlan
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

func (f *fakeRepo) ListSignups(context.Context) ([]domain.SignupSummary, error) {
	return f.signups, nil
}

func (f *fakeRepo) ListVenues(context.Context) ([]domain.Venue, error) { return f.venues, nil }

func (f *fakeRepo) CreateVenue(_ context.Context, in domain.VenueInput) (domain.Venue, error) {
	v := domain.Venue{ID: "2b0c5a1e-0000-4000-8000-000000000001", VenueInput: in, CityName: "São Paulo", Active: true}
	f.venues = append(f.venues, v)
	return v, nil
}

func (f *fakeRepo) ListSeries(context.Context) ([]domain.Series, error) { return f.series, nil }

func (f *fakeRepo) GetSeries(_ context.Context, id string) (domain.Series, error) {
	for _, s := range f.series {
		if s.ID == id {
			return s, nil
		}
	}
	return domain.Series{}, domain.ErrNotFound
}

func (f *fakeRepo) CreateSeries(_ context.Context, in domain.SeriesInput) (domain.Series, error) {
	if f.seriesErr != nil {
		return domain.Series{}, f.seriesErr
	}
	s := domain.Series{
		ID: testSeriesID, CitySlug: in.CitySlug, CityName: "São Paulo", Timezone: "America/Sao_Paulo",
		Currency: "BRL", VenueID: in.VenueID, VenueName: "Luderia", Weekday: in.Weekday,
		StartTime: in.StartTime, DurationMinutes: in.DurationMinutes, Capacity: in.Capacity,
		BookingCutoffHours: in.BookingCutoffHours, Status: "active",
	}
	f.series = append(f.series, s)
	return s, nil
}

func (f *fakeRepo) CreateEvent(_ context.Context, p domain.EventPlan) (domain.Event, error) {
	if f.eventErr != nil {
		return domain.Event{}, f.eventErr
	}
	f.createdPlans = append(f.createdPlans, p)
	return domain.Event{
		ID: "3c1d6b2f-0000-4000-8000-000000000002", SeriesID: p.SeriesID, CitySlug: "sao-paulo",
		CityName: "São Paulo", Timezone: "America/Sao_Paulo", VenueName: "Luderia",
		StartsAt: p.StartsAt, EndsAt: p.EndsAt, BookingClosesAt: p.BookingClosesAt,
		Capacity: 20, PriceCents: p.PriceCents, Currency: "BRL", IsPilot: p.IsPilot, Status: "open",
	}, nil
}

func (f *fakeRepo) ListEvents(_ context.Context, since time.Time) ([]domain.Event, error) {
	f.eventsSince = since
	return f.events, nil
}
