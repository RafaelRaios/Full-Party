package store_test

import (
	"context"
	"crypto/rand"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/store"
	"github.com/RafaelRaios/Full-Party/api/internal/testdb"
)

func open(t *testing.T) *store.Store {
	t.Helper()
	st, err := store.New(t.Context(), testdb.URL(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)
	return st
}

// uniqueEmail keeps tests independent from data left on the shared test branch.
func uniqueEmail(t *testing.T, st *store.Store) string {
	t.Helper()
	email := "test-" + rand.Text()[:12] + "@example.com"
	t.Cleanup(func() {
		// t.Context() is already canceled when cleanups run.
		if _, err := st.Pool.Exec(context.Background(), "DELETE FROM users WHERE email = $1", email); err != nil {
			t.Errorf("clean up test user: %v", err)
		}
	})
	return email
}

func TestListOpenCities(t *testing.T) {
	st := open(t)
	cities, err := st.ListOpenCities(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	var slugs []string
	for _, c := range cities {
		slugs = append(slugs, c.Slug)
	}
	if len(slugs) == 0 || slugs[0] != "sao-paulo" {
		t.Fatalf("São Paulo must come first: %v", slugs)
	}
	for _, want := range []string{"belo-horizonte", "rio-de-janeiro"} {
		if !slices.Contains(slugs, want) {
			t.Fatalf("missing %s: %v", want, slugs)
		}
	}
	if slices.Contains(slugs, "santa-monica") {
		t.Fatalf("paused city listed: %v", slugs)
	}
}

func TestListSignupQuestions(t *testing.T) {
	st := open(t)
	qs, err := st.ListProfileQuestions(t.Context(), "signup")
	if err != nil {
		t.Fatal(err)
	}
	if len(qs) != 6 {
		t.Fatalf("want 6 signup questions, got %d", len(qs))
	}
	first := qs[0]
	if first.Key != "board_game_experience" || first.Prompt["pt-BR"] == "" || len(first.Options) == 0 {
		t.Fatalf("unexpected first question %+v", first)
	}
	if first.Options[0].Label["en-US"] == "" {
		t.Fatalf("option label missing en-US: %+v", first.Options[0])
	}
}

func signupFor(t *testing.T, st *store.Store, email string) domain.Signup {
	t.Helper()
	qs, err := st.ListProfileQuestions(t.Context(), "signup")
	if err != nil {
		t.Fatal(err)
	}
	answers := map[string][]string{}
	for _, q := range qs {
		answers[q.Key] = []string{q.Options[0].Value}
	}
	answers["game_styles"] = []string{"party", "cards"}
	return domain.Signup{
		FirstName:          "Ana",
		Email:              email,
		CitySlug:           "sao-paulo",
		BirthDate:          time.Date(1998, 5, 20, 0, 0, 0, 0, time.UTC),
		Availability:       []domain.AvailabilitySlot{{Weekday: 4, TimeBand: "evening_early"}},
		Answers:            answers,
		AcquisitionChannel: "instagram",
		Locale:             "pt-BR",
	}
}

func TestCreateSignup(t *testing.T) {
	st := open(t)
	email := uniqueEmail(t, st)
	id, err := st.CreateSignup(t.Context(), signupFor(t, st, email))
	if err != nil {
		t.Fatal(err)
	}

	var answers, consents, slots, channels int
	var styles string
	err = st.Pool.QueryRow(t.Context(), `
		SELECT
		  (SELECT count(*) FROM profile_answers WHERE user_id = $1),
		  (SELECT count(*) FROM consents WHERE user_id = $1),
		  (SELECT count(*) FROM user_availability WHERE user_id = $1),
		  (SELECT count(*) FROM acquisitions WHERE user_id = $1 AND channel = 'instagram'),
		  (SELECT a.value::text FROM profile_answers a JOIN profile_questions q ON q.id = a.question_id
		   WHERE a.user_id = $1 AND q.key = 'game_styles')`, id).
		Scan(&answers, &consents, &slots, &channels, &styles)
	if err != nil {
		t.Fatal(err)
	}
	if answers != 6 || consents != 2 || slots != 1 || channels != 1 {
		t.Fatalf("answers=%d consents=%d slots=%d channels=%d", answers, consents, slots, channels)
	}
	if styles != `["party", "cards"]` {
		t.Fatalf("multi answer stored as %s", styles)
	}
}

func TestCreateSignupDuplicateEmail(t *testing.T) {
	st := open(t)
	email := uniqueEmail(t, st)
	if _, err := st.CreateSignup(t.Context(), signupFor(t, st, email)); err != nil {
		t.Fatal(err)
	}
	in := signupFor(t, st, email)
	_, err := st.CreateSignup(t.Context(), in)
	if !errors.Is(err, domain.ErrContactTaken) {
		t.Fatalf("want ErrContactTaken, got %v", err)
	}
}

func TestCreateSignupPausedCity(t *testing.T) {
	st := open(t)
	in := signupFor(t, st, uniqueEmail(t, st))
	in.CitySlug = "santa-monica"
	if _, err := st.CreateSignup(t.Context(), in); !errors.Is(err, store.ErrUnknownCity) {
		t.Fatalf("want ErrUnknownCity, got %v", err)
	}
}
