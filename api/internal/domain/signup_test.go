package domain

import (
	"slices"
	"testing"
	"time"
)

var today = time.Date(2026, 12, 8, 0, 0, 0, 0, time.UTC)

func testCities() []City {
	return []City{
		{Slug: "sao-paulo", Status: "validating"},
		{Slug: "rio-de-janeiro", Status: "planned"},
	}
}

func testQuestions() []ProfileQuestion {
	opts := func(values ...string) []ProfileOption {
		var out []ProfileOption
		for _, v := range values {
			out = append(out, ProfileOption{Value: v})
		}
		return out
	}
	return []ProfileQuestion{
		{Key: "board_game_experience", AnswerType: "single", Options: opts("beginner", "casual")},
		{Key: "game_styles", AnswerType: "multi", Options: opts("party", "strategy", "cards", "anything"), MaxChoices: 3},
		{Key: "table_vibe", AnswerType: "scale", Options: opts("1", "2", "3", "4", "5")},
	}
}

func validSignup() Signup {
	return Signup{
		FirstName:    "  Ana   Maria ",
		Email:        " Ana@Example.COM ",
		CitySlug:     "sao-paulo",
		BirthDate:    time.Date(1998, 5, 20, 0, 0, 0, 0, time.UTC),
		Availability: []AvailabilitySlot{{Weekday: 4, TimeBand: "evening_early"}, {Weekday: 4, TimeBand: "evening_early"}},
		Answers: map[string][]string{
			"board_game_experience": {"casual"},
			"game_styles":           {"party", "cards", "party"},
			"table_vibe":            {"3"},
		},
		Locale: "pt-BR",
	}
}

func TestValidateSignupNormalizes(t *testing.T) {
	got, errs := ValidateSignup(validSignup(), true, testCities(), testQuestions(), today)
	if errs != nil {
		t.Fatalf("unexpected errors %v", errs)
	}
	if got.FirstName != "Ana Maria" || got.Email != "ana@example.com" {
		t.Fatalf("not normalized: %q %q", got.FirstName, got.Email)
	}
	if len(got.Availability) != 1 {
		t.Fatalf("duplicate slot kept: %v", got.Availability)
	}
	if !slices.Equal(got.Answers["game_styles"], []string{"party", "cards"}) {
		t.Fatalf("answers not deduplicated: %v", got.Answers["game_styles"])
	}
}

func TestValidateSignupPhoneOnly(t *testing.T) {
	in := validSignup()
	in.Email = ""
	in.Phone = "+55 (11) 91234-5678"
	got, errs := ValidateSignup(in, true, testCities(), testQuestions(), today)
	if errs != nil {
		t.Fatalf("unexpected errors %v", errs)
	}
	if got.Phone != "+5511912345678" {
		t.Fatalf("phone %q", got.Phone)
	}
}

func TestValidateSignupErrors(t *testing.T) {
	cases := []struct {
		name   string
		change func(*Signup)
		accept bool
		field  string
		code   string
	}{
		{"empty name", func(s *Signup) { s.FirstName = "  " }, true, "firstName", CodeRequired},
		{"long name", func(s *Signup) { s.FirstName = string(make([]rune, 81)) + "x" }, true, "firstName", CodeTooLong},
		{"no contact", func(s *Signup) { s.Email = "" }, true, "contact", CodeRequired},
		{"bad email", func(s *Signup) { s.Email = "ana@localhost" }, true, "email", CodeInvalid},
		{"email with name", func(s *Signup) { s.Email = "Ana <ana@example.com>" }, true, "email", CodeInvalid},
		{"phone without country", func(s *Signup) { s.Email = ""; s.Phone = "11912345678" }, true, "phone", CodeInvalid},
		{"unknown city", func(s *Signup) { s.CitySlug = "santa-monica" }, true, "citySlug", CodeInvalid},
		{"no birth date", func(s *Signup) { s.BirthDate = time.Time{} }, true, "birthDate", CodeRequired},
		{"future birth date", func(s *Signup) { s.BirthDate = today.AddDate(0, 0, 1) }, true, "birthDate", CodeInvalid},
		{"under 18", func(s *Signup) { s.BirthDate = today.AddDate(-18, 0, 1) }, true, "birthDate", CodeTooYoung},
		{"no availability", func(s *Signup) { s.Availability = nil }, true, "availability", CodeRequired},
		{"bad weekday", func(s *Signup) { s.Availability = []AvailabilitySlot{{Weekday: 7, TimeBand: "morning"}} }, true, "availability", CodeInvalid},
		{"bad time band", func(s *Signup) { s.Availability = []AvailabilitySlot{{Weekday: 1, TimeBand: "night"}} }, true, "availability", CodeInvalid},
		{"missing answer", func(s *Signup) { delete(s.Answers, "table_vibe") }, true, "answers.table_vibe", CodeRequired},
		{"two values on single", func(s *Signup) { s.Answers["board_game_experience"] = []string{"beginner", "casual"} }, true, "answers.board_game_experience", CodeTooMany},
		{"over max choices", func(s *Signup) { s.Answers["game_styles"] = []string{"party", "strategy", "cards", "anything"} }, true, "answers.game_styles", CodeTooMany},
		{"unknown option", func(s *Signup) { s.Answers["table_vibe"] = []string{"9"} }, true, "answers.table_vibe", CodeUnknownOption},
		{"unknown question", func(s *Signup) { s.Answers["religion"] = []string{"x"} }, true, "answers.religion", CodeUnknownOption},
		{"bad channel", func(s *Signup) { s.AcquisitionChannel = "tv" }, true, "acquisitionChannel", CodeInvalid},
		{"bad locale", func(s *Signup) { s.Locale = "fr-FR" }, true, "locale", CodeInvalid},
		{"terms not accepted", func(s *Signup) {}, false, "acceptTerms", CodeMustAccept},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			in := validSignup()
			tc.change(&in)
			_, errs := ValidateSignup(in, tc.accept, testCities(), testQuestions(), today)
			if !slices.Contains(errs, FieldError{Field: tc.field, Code: tc.code}) {
				t.Fatalf("want %s/%s, got %v", tc.field, tc.code, errs)
			}
		})
	}
}

func TestAge(t *testing.T) {
	birth := time.Date(2000, 12, 9, 0, 0, 0, 0, time.UTC)
	if got := Age(birth, today); got != 25 {
		t.Fatalf("day before birthday: %d", got)
	}
	if got := Age(birth, today.AddDate(0, 0, 1)); got != 26 {
		t.Fatalf("on birthday: %d", got)
	}
}
