package httpapi_test

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
	"github.com/RafaelRaios/Full-Party/api/internal/domain"
)

const (
	adminToken   = "test-admin-token-0123456789abcdef"
	testSeriesID = "1a2b3c4d-0000-4000-8000-000000000003"
	testVenueID  = "2b0c5a1e-0000-4000-8000-000000000001"
)

func adminConfig() config.Config {
	cfg := devConfig()
	cfg.AdminToken = adminToken
	return cfg
}

func doAdmin(h http.Handler, method, path, token string, body *string) *httptest.ResponseRecorder {
	var r *strings.Reader
	if body != nil {
		r = strings.NewReader(*body)
	} else {
		r = strings.NewReader("")
	}
	req := httptest.NewRequest(method, path, r)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if method != http.MethodGet {
		req.Header.Set("Origin", webOrigin)
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func str(s string) *string { return &s }

func TestAdminDisabledWithoutToken(t *testing.T) {
	h := newHandler(t, devConfig(), &fakeRepo{})
	rec := doAdmin(h, http.MethodGet, "/admin/signups", "anything", nil)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status %d, want 404", rec.Code)
	}
}

func TestAdminRequiresToken(t *testing.T) {
	h := newHandler(t, adminConfig(), &fakeRepo{})
	for _, token := range []string{"", "wrong", adminToken + "x"} {
		rec := doAdmin(h, http.MethodGet, "/admin/signups", token, nil)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("token %q: status %d, want 401", token, rec.Code)
		}
	}
	rec := doAdmin(h, http.MethodGet, "/admin/signups", adminToken, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("admin answers must not be cached")
	}
}

func TestAdminTokenDoesNotGuardPublicRoutes(t *testing.T) {
	h := newHandler(t, adminConfig(), &fakeRepo{})
	if rec := do(h, http.MethodGet, "/cities", "", nil); rec.Code != http.StatusOK {
		t.Fatalf("status %d", rec.Code)
	}
}

func TestAdminListSignups(t *testing.T) {
	repo := &fakeRepo{signups: []domain.SignupSummary{{
		ID: "6f1c1c1e-6c55-4f3c-9a3e-2b1f7b0d6a10", FirstName: "Ana", Email: "ana@example.com",
		CitySlug: "sao-paulo", CityName: "São Paulo",
		BirthDate:    time.Date(2000, 12, 9, 0, 0, 0, 0, time.UTC),
		CreatedAt:    time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC),
		Availability: []domain.AvailabilitySlot{{Weekday: 4, TimeBand: "evening_early"}},
		Answers:      map[string][]string{"table_vibe": {"3"}, "game_styles": {"party", "cards"}},
	}}}
	rec := doAdmin(newHandler(t, adminConfig(), repo), http.MethodGet, "/admin/signups", adminToken, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var got struct {
		Signups []struct {
			FirstName string  `json:"firstName"`
			Age       int     `json:"age"`
			Phone     *string `json:"phone"`
			Answers   []struct {
				Key    string   `json:"key"`
				Values []string `json:"values"`
			} `json:"answers"`
		} `json:"signups"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	s := got.Signups[0]
	// Born 2000-12-09, today 2026-12-08: still 25.
	if s.FirstName != "Ana" || s.Age != 25 || s.Phone != nil {
		t.Fatalf("unexpected %+v", s)
	}
	if len(s.Answers) != 2 || s.Answers[0].Key != "game_styles" || len(s.Answers[0].Values) != 2 {
		t.Fatalf("answers must be sorted by key: %+v", s.Answers)
	}
}

func TestAdminCreateVenue(t *testing.T) {
	repo := &fakeRepo{}
	h := newHandler(t, adminConfig(), repo)
	rec := doAdmin(h, http.MethodPost, "/admin/venues", adminToken,
		str(`{"citySlug":"sao-paulo","name":" Luderia  Central ","kind":"board_game_bar","neighborhood":"Pinheiros"}`))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	if repo.venues[0].Name != "Luderia Central" {
		t.Fatalf("name not normalized: %q", repo.venues[0].Name)
	}

	rec = doAdmin(h, http.MethodPost, "/admin/venues", adminToken, str(`{"citySlug":"curitiba","name":"","kind":"board_game_bar"}`))
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	for _, want := range []string{`"citySlug"`, `"name"`} {
		if !strings.Contains(rec.Body.String(), want) {
			t.Fatalf("missing %s in %s", want, rec.Body)
		}
	}
}

func TestAdminMutationsCheckOrigin(t *testing.T) {
	h := newHandler(t, adminConfig(), &fakeRepo{})
	req := httptest.NewRequest(http.MethodPost, "/admin/venues", strings.NewReader(`{}`))
	req.Header.Set("Authorization", "Bearer "+adminToken)
	req.Header.Set("Origin", "https://evil.example")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("status %d, want 403", rec.Code)
	}
}

const seriesBody = `{"citySlug":"sao-paulo","venueId":"` + testVenueID + `","weekday":4,"startTime":"19:30","durationMinutes":150,"capacity":20,"bookingCutoffHours":48}`

func TestAdminCreateSeries(t *testing.T) {
	repo := &fakeRepo{}
	h := newHandler(t, adminConfig(), repo)
	rec := doAdmin(h, http.MethodPost, "/admin/series", adminToken, str(seriesBody))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	if !strings.Contains(rec.Body.String(), `"startTime":"19:30"`) {
		t.Fatalf("unexpected body %s", rec.Body)
	}

	repo.seriesErr = domain.ErrSeriesExists
	if rec := doAdmin(h, http.MethodPost, "/admin/series", adminToken, str(seriesBody)); rec.Code != http.StatusConflict {
		t.Fatalf("status %d, want 409", rec.Code)
	}
	repo.seriesErr = domain.ErrUnknownVenue
	rec = doAdmin(h, http.MethodPost, "/admin/series", adminToken, str(seriesBody))
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), `"venueId"`) {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}

	bad := strings.Replace(seriesBody, `"19:30"`, `"7pm"`, 1)
	rec = doAdmin(h, http.MethodPost, "/admin/series", adminToken, str(bad))
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), `"startTime"`) {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
}

func seriesRepo() *fakeRepo {
	return &fakeRepo{series: []domain.Series{{
		ID: testSeriesID, CitySlug: "sao-paulo", Timezone: "America/Sao_Paulo", Currency: "BRL",
		VenueID: testVenueID, Weekday: 4, StartTime: "19:30", DurationMinutes: 150,
		Capacity: 20, BookingCutoffHours: 48, Status: "active",
	}}}
}

func TestAdminCreateEvent(t *testing.T) {
	repo := seriesRepo()
	h := newHandler(t, adminConfig(), repo)
	path := "/admin/series/" + testSeriesID + "/events"

	rec := doAdmin(h, http.MethodPost, path, adminToken, str(`{"date":"2026-12-17","isPilot":true,"priceCents":0}`))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	if !strings.Contains(rec.Body.String(), `"startsAt":"2026-12-17T22:30:00Z"`) {
		t.Fatalf("19:30 in São Paulo must be stored as 22:30 UTC: %s", rec.Body)
	}

	rec = doAdmin(h, http.MethodPost, path, adminToken, str(`{"date":"2026-12-16","isPilot":true,"priceCents":0}`))
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), "wrong_weekday") {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}

	repo.eventErr = domain.ErrEventExists
	if rec := doAdmin(h, http.MethodPost, path, adminToken, str(`{"date":"2026-12-17","isPilot":false,"priceCents":1490}`)); rec.Code != http.StatusConflict {
		t.Fatalf("status %d, want 409", rec.Code)
	}

	unknown := "/admin/series/9e9e9e9e-0000-4000-8000-000000000009/events"
	if rec := doAdmin(h, http.MethodPost, unknown, adminToken, str(`{"date":"2026-12-17","isPilot":true,"priceCents":0}`)); rec.Code != http.StatusNotFound {
		t.Fatalf("status %d, want 404", rec.Code)
	}
}

func TestAdminListEventsLooksBack30Days(t *testing.T) {
	repo := seriesRepo()
	rec := doAdmin(newHandler(t, adminConfig(), repo), http.MethodGet, "/admin/events", adminToken, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	if want := time.Date(2026, 11, 8, 12, 0, 0, 0, time.UTC); !repo.eventsSince.Equal(want) {
		t.Fatalf("since %v, want %v", repo.eventsSince, want)
	}
}

func TestAdminStoreFailureIs500WithoutDetails(t *testing.T) {
	repo := seriesRepo()
	repo.eventErr = errors.New("connection refused to secret-host")
	rec := doAdmin(newHandler(t, adminConfig(), repo), http.MethodPost, "/admin/series/"+testSeriesID+"/events",
		adminToken, str(`{"date":"2026-12-17","isPilot":true,"priceCents":0}`))
	if rec.Code != http.StatusInternalServerError || strings.Contains(rec.Body.String(), "secret-host") {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
}
