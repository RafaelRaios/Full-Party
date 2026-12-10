package store_test

import (
	"context"
	"crypto/rand"
	"errors"
	"testing"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/store"
)

// adminCity is a planned city, so these tests do not touch São Paulo data.
const adminCity = "rio-de-janeiro"

// newVenue creates a venue and removes it, with its series and events, at the end.
func newVenue(t *testing.T, st *store.Store) domain.Venue {
	t.Helper()
	v, err := st.CreateVenue(t.Context(), domain.VenueInput{
		CitySlug: adminCity, Name: "Test venue " + rand.Text()[:8], Kind: "board_game_bar",
		Neighborhood: "Botafogo",
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		ctx := context.Background() // t.Context() is canceled before cleanups run
		for _, q := range []string{
			"DELETE FROM events WHERE series_id IN (SELECT id FROM event_series WHERE default_venue_id = $1)",
			"DELETE FROM event_series WHERE default_venue_id = $1",
			"DELETE FROM venues WHERE id = $1",
		} {
			if _, err := st.Pool.Exec(ctx, q, v.ID); err != nil {
				t.Errorf("clean up venue: %v", err)
			}
		}
	})
	return v
}

func TestCreateAndListVenues(t *testing.T) {
	st := open(t)
	v := newVenue(t, st)
	if v.CityName != "Rio de Janeiro" || v.Neighborhood != "Botafogo" || v.Address != "" || !v.Active {
		t.Fatalf("unexpected venue %+v", v)
	}
	venues, err := st.ListVenues(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, x := range venues {
		found = found || x.ID == v.ID
	}
	if !found {
		t.Fatal("new venue not listed")
	}
}

func TestCreateVenuePausedCity(t *testing.T) {
	st := open(t)
	_, err := st.CreateVenue(t.Context(), domain.VenueInput{CitySlug: "santa-monica", Name: "X", Kind: "bar"})
	if !errors.Is(err, store.ErrUnknownCity) {
		t.Fatalf("want ErrUnknownCity, got %v", err)
	}
}

func seriesInput(venueID string) domain.SeriesInput {
	return domain.SeriesInput{
		CitySlug: adminCity, VenueID: venueID, Weekday: 4, StartTime: "19:30",
		DurationMinutes: 150, Capacity: 20, BookingCutoffHours: 48,
	}
}

func TestSeriesAndEvents(t *testing.T) {
	st := open(t)
	v := newVenue(t, st)

	series, err := st.CreateSeries(t.Context(), seriesInput(v.ID))
	if err != nil {
		t.Fatal(err)
	}
	if series.StartTime != "19:30" || series.VenueName != v.Name || series.Currency != "BRL" || series.Status != "active" {
		t.Fatalf("unexpected series %+v", series)
	}

	// One active weekly slot per city.
	if _, err := st.CreateSeries(t.Context(), seriesInput(v.ID)); !errors.Is(err, domain.ErrSeriesExists) {
		t.Fatalf("want ErrSeriesExists, got %v", err)
	}

	got, err := st.GetSeries(t.Context(), series.ID)
	if err != nil || got.ID != series.ID {
		t.Fatalf("get series: %v %+v", err, got)
	}

	date := nextWeekday(time.Now().UTC().AddDate(0, 0, 7), time.Thursday)
	plan, errs := domain.PlanEvent(series, date, true, 0, time.Now())
	if errs != nil {
		t.Fatalf("plan: %v", errs)
	}
	event, err := st.CreateEvent(t.Context(), plan)
	if err != nil {
		t.Fatal(err)
	}
	if !event.StartsAt.Equal(plan.StartsAt) || event.Status != "open" || !event.IsPilot ||
		event.Currency != "BRL" || event.Capacity != 20 || event.VenueName != v.Name {
		t.Fatalf("unexpected event %+v", event)
	}

	if _, err := st.CreateEvent(t.Context(), plan); !errors.Is(err, domain.ErrEventExists) {
		t.Fatalf("want ErrEventExists, got %v", err)
	}

	events, err := st.ListEvents(t.Context(), time.Now().Add(-time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, e := range events {
		found = found || e.ID == event.ID
	}
	if !found {
		t.Fatal("new event not listed")
	}
}

func TestCreateSeriesVenueFromOtherCity(t *testing.T) {
	st := open(t)
	v := newVenue(t, st) // in Rio
	in := seriesInput(v.ID)
	in.CitySlug = "belo-horizonte"
	if _, err := st.CreateSeries(t.Context(), in); !errors.Is(err, domain.ErrUnknownVenue) {
		t.Fatalf("want ErrUnknownVenue, got %v", err)
	}
}

func TestGetSeriesUnknown(t *testing.T) {
	st := open(t)
	for _, id := range []string{"9e9e9e9e-0000-4000-8000-000000000009", "not-a-uuid"} {
		if _, err := st.GetSeries(t.Context(), id); !errors.Is(err, domain.ErrNotFound) {
			t.Fatalf("%s: want ErrNotFound, got %v", id, err)
		}
	}
}

func TestListSignupsIncludesProfile(t *testing.T) {
	st := open(t)
	email := uniqueEmail(t, st)
	in := signupFor(t, st, email)
	id, err := st.CreateSignup(t.Context(), in)
	if err != nil {
		t.Fatal(err)
	}
	signups, err := st.ListSignups(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range signups {
		if s.ID != id {
			continue
		}
		if s.Email != email || s.CitySlug != in.CitySlug || len(s.Availability) != len(in.Availability) ||
			len(s.Answers) != len(in.Answers) || s.BirthDate.IsZero() {
			t.Fatalf("unexpected summary %+v", s)
		}
		for key, values := range in.Answers {
			if len(s.Answers[key]) != len(values) {
				t.Fatalf("answer %s: got %v, want %v", key, s.Answers[key], values)
			}
		}
		return
	}
	t.Fatal("new signup not listed")
}

func nextWeekday(from time.Time, day time.Weekday) time.Time {
	for from.Weekday() != day {
		from = from.AddDate(0, 0, 1)
	}
	return time.Date(from.Year(), from.Month(), from.Day(), 0, 0, 0, 0, time.UTC)
}
