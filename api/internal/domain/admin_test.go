package domain

import (
	"slices"
	"strings"
	"testing"
	"time"
)

func fieldCodes(errs []FieldError) []string {
	var out []string
	for _, e := range errs {
		out = append(out, e.Field+":"+e.Code)
	}
	return out
}

func TestValidateVenue(t *testing.T) {
	ok := VenueInput{CitySlug: "sao-paulo", Name: "  Ludus   Luderia ", Kind: "board_game_bar", Neighborhood: " Pinheiros "}
	got, errs := ValidateVenue(ok, testCities())
	if errs != nil {
		t.Fatalf("unexpected errors %v", fieldCodes(errs))
	}
	if got.Name != "Ludus Luderia" || got.Neighborhood != "Pinheiros" {
		t.Fatalf("not normalized: %+v", got)
	}

	tests := []struct {
		name string
		edit func(*VenueInput)
		want string
	}{
		{"unknown city", func(v *VenueInput) { v.CitySlug = "curitiba" }, "citySlug:invalid"},
		{"no name", func(v *VenueInput) { v.Name = "  " }, "name:required"},
		{"long name", func(v *VenueInput) { v.Name = strings.Repeat("a", maxVenueName+1) }, "name:too_long"},
		{"unknown kind", func(v *VenueInput) { v.Kind = "club" }, "kind:invalid"},
		{"long notes", func(v *VenueInput) { v.Notes = strings.Repeat("a", maxVenueNotes+1) }, "notes:too_long"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			in := ok
			tt.edit(&in)
			_, errs := ValidateVenue(in, testCities())
			if !slices.Contains(fieldCodes(errs), tt.want) {
				t.Fatalf("want %s, got %v", tt.want, fieldCodes(errs))
			}
		})
	}
}

func TestValidateSeries(t *testing.T) {
	ok := SeriesInput{
		CitySlug: "sao-paulo", VenueID: "v1", Weekday: 4, StartTime: "19:30",
		DurationMinutes: 150, Capacity: 20, BookingCutoffHours: 48,
	}
	if errs := ValidateSeries(ok, testCities()); errs != nil {
		t.Fatalf("unexpected errors %v", fieldCodes(errs))
	}

	tests := []struct {
		name string
		edit func(*SeriesInput)
		want string
	}{
		{"unknown city", func(s *SeriesInput) { s.CitySlug = "x" }, "citySlug:invalid"},
		{"no venue", func(s *SeriesInput) { s.VenueID = "" }, "venueId:required"},
		{"weekday 7", func(s *SeriesInput) { s.Weekday = 7 }, "weekday:invalid"},
		{"bad time", func(s *SeriesInput) { s.StartTime = "25:00" }, "startTime:invalid"},
		{"time without zero", func(s *SeriesInput) { s.StartTime = "9:30" }, "startTime:invalid"},
		{"short meetup", func(s *SeriesInput) { s.DurationMinutes = 10 }, "durationMinutes:out_of_range"},
		{"less than a table", func(s *SeriesInput) { s.Capacity = 3 }, "capacity:out_of_range"},
		{"cutoff over a week", func(s *SeriesInput) { s.BookingCutoffHours = 200 }, "bookingCutoffHours:out_of_range"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			in := ok
			tt.edit(&in)
			if got := fieldCodes(ValidateSeries(in, testCities())); !slices.Contains(got, tt.want) {
				t.Fatalf("want %s, got %v", tt.want, got)
			}
		})
	}
}

func spSeries() Series {
	return Series{
		ID: "s1", Timezone: "America/Sao_Paulo", Weekday: 4, StartTime: "19:30",
		DurationMinutes: 150, BookingCutoffHours: 48,
	}
}

func TestPlanEventInCityTime(t *testing.T) {
	now := time.Date(2026, 12, 8, 12, 0, 0, 0, time.UTC)  // a Tuesday
	date := time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC) // a Thursday
	plan, errs := PlanEvent(spSeries(), date, true, 0, now)
	if errs != nil {
		t.Fatalf("unexpected errors %v", fieldCodes(errs))
	}
	// 19:30 in São Paulo (UTC-3) is 22:30 UTC.
	if want := time.Date(2026, 12, 17, 22, 30, 0, 0, time.UTC); !plan.StartsAt.Equal(want) {
		t.Fatalf("starts %v, want %v", plan.StartsAt, want)
	}
	if want := time.Date(2026, 12, 18, 1, 0, 0, 0, time.UTC); !plan.EndsAt.Equal(want) {
		t.Fatalf("ends %v, want %v", plan.EndsAt, want)
	}
	if want := time.Date(2026, 12, 15, 22, 30, 0, 0, time.UTC); !plan.BookingClosesAt.Equal(want) {
		t.Fatalf("booking closes %v, want %v", plan.BookingClosesAt, want)
	}
	if plan.StartsAt.Location() != time.UTC {
		t.Fatal("times must be stored in UTC")
	}
}

func TestPlanEventErrors(t *testing.T) {
	now := time.Date(2026, 12, 8, 12, 0, 0, 0, time.UTC)
	thursday := time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC)
	tests := []struct {
		name  string
		date  time.Time
		pilot bool
		price int
		want  string
	}{
		{"wrong weekday", time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC), false, 1490, "date:wrong_weekday"},
		{"in the past", time.Date(2026, 12, 3, 0, 0, 0, 0, time.UTC), false, 1490, "date:in_past"},
		{"pilot must be free", thursday, true, 1490, "priceCents:invalid"},
		{"negative price", thursday, false, -1, "priceCents:out_of_range"},
		{"huge price", thursday, false, MaxPriceCents + 1, "priceCents:out_of_range"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, errs := PlanEvent(spSeries(), tt.date, tt.pilot, tt.price, now)
			if got := fieldCodes(errs); !slices.Contains(got, tt.want) {
				t.Fatalf("want %s, got %v", tt.want, got)
			}
		})
	}
}

func TestClock(t *testing.T) {
	m, ok := ParseClock("07:05")
	if !ok || m != 425 || FormatClock(m) != "07:05" {
		t.Fatalf("got %d %v %s", m, ok, FormatClock(m))
	}
}
