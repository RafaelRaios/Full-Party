package domain

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
	_ "time/tzdata" // the production image (distroless) has no zoneinfo
	"unicode/utf8"
)

var (
	// ErrNotFound means the record does not exist.
	ErrNotFound = errors.New("not found")
	// ErrSeriesExists means the city already has an active weekly slot.
	ErrSeriesExists = errors.New("city already has an active weekly slot")
	// ErrEventExists means the series already has a meetup at that time.
	ErrEventExists = errors.New("meetup already scheduled")
	// ErrUnknownVenue means the venue does not exist, is inactive, or is in another city.
	ErrUnknownVenue = errors.New("unknown venue for this city")
)

const (
	CodeOutOfRange   = "out_of_range"
	CodeWrongWeekday = "wrong_weekday"
	CodeInPast       = "in_past"
)

// Limits for the admin forms.
const (
	MinSeriesDuration = 30
	MaxSeriesDuration = 480
	MinSeriesCapacity = 4 // one table
	MaxSeriesCapacity = 60
	MaxCutoffHours    = 168
	MaxPriceCents     = 100_000
	maxVenueName      = 120
	maxVenueText      = 200
	maxVenueNotes     = 1000
)

var venueKinds = []string{"board_game_bar", "bar", "restaurant", "cafe", "park", "gym", "studio", "other"}

// SignupSummary is one registered person, as the admin sees it.
type SignupSummary struct {
	ID                 string
	FirstName          string
	Email              string
	Phone              string
	CitySlug           string
	CityName           string
	BirthDate          time.Time // zero when unknown
	CreatedAt          time.Time
	Availability       []AvailabilitySlot
	Answers            map[string][]string
	AcquisitionChannel string
}

type VenueInput struct {
	CitySlug     string
	Name         string
	Kind         string
	Neighborhood string
	Address      string
	Notes        string
}

type Venue struct {
	ID string
	VenueInput
	CityName string
	Active   bool
}

// ValidateVenue trims the text fields and checks them.
func ValidateVenue(in VenueInput, cities []City) (VenueInput, []FieldError) {
	var errs []FieldError
	add := func(field, code string) { errs = append(errs, FieldError{Field: field, Code: code}) }

	in.Name = strings.Join(strings.Fields(in.Name), " ")
	in.Neighborhood = strings.TrimSpace(in.Neighborhood)
	in.Address = strings.TrimSpace(in.Address)
	in.Notes = strings.TrimSpace(in.Notes)

	if !slices.ContainsFunc(cities, func(c City) bool { return c.Slug == in.CitySlug }) {
		add("citySlug", CodeInvalid)
	}
	switch {
	case in.Name == "":
		add("name", CodeRequired)
	case utf8.RuneCountInString(in.Name) > maxVenueName:
		add("name", CodeTooLong)
	}
	if !slices.Contains(venueKinds, in.Kind) {
		add("kind", CodeInvalid)
	}
	if utf8.RuneCountInString(in.Neighborhood) > maxVenueText {
		add("neighborhood", CodeTooLong)
	}
	if utf8.RuneCountInString(in.Address) > maxVenueText {
		add("address", CodeTooLong)
	}
	if utf8.RuneCountInString(in.Notes) > maxVenueNotes {
		add("notes", CodeTooLong)
	}
	return in, errs
}

type SeriesInput struct {
	CitySlug           string
	VenueID            string
	Weekday            int
	StartTime          string // HH:MM, local time in the city
	DurationMinutes    int
	Capacity           int
	BookingCutoffHours int
}

// Series is the weekly time slot of a city.
type Series struct {
	ID                 string
	CitySlug           string
	CityName           string
	Timezone           string
	Currency           string
	VenueID            string
	VenueName          string
	Weekday            int
	StartTime          string // HH:MM
	DurationMinutes    int
	Capacity           int
	BookingCutoffHours int
	Status             string
}

// ParseClock reads HH:MM and returns the minutes since midnight.
func ParseClock(s string) (int, bool) {
	t, err := time.Parse("15:04", s)
	if err != nil || len(s) != 5 {
		return 0, false
	}
	return t.Hour()*60 + t.Minute(), true
}

// FormatClock turns minutes since midnight into HH:MM.
func FormatClock(minutes int) string {
	return fmt.Sprintf("%02d:%02d", minutes/60, minutes%60)
}

func ValidateSeries(in SeriesInput, cities []City) []FieldError {
	var errs []FieldError
	add := func(field, code string) { errs = append(errs, FieldError{Field: field, Code: code}) }

	if !slices.ContainsFunc(cities, func(c City) bool { return c.Slug == in.CitySlug }) {
		add("citySlug", CodeInvalid)
	}
	if in.VenueID == "" {
		add("venueId", CodeRequired)
	}
	if in.Weekday < 0 || in.Weekday > 6 {
		add("weekday", CodeInvalid)
	}
	if _, ok := ParseClock(in.StartTime); !ok {
		add("startTime", CodeInvalid)
	}
	if in.DurationMinutes < MinSeriesDuration || in.DurationMinutes > MaxSeriesDuration {
		add("durationMinutes", CodeOutOfRange)
	}
	if in.Capacity < MinSeriesCapacity || in.Capacity > MaxSeriesCapacity {
		add("capacity", CodeOutOfRange)
	}
	if in.BookingCutoffHours < 0 || in.BookingCutoffHours > MaxCutoffHours {
		add("bookingCutoffHours", CodeOutOfRange)
	}
	return errs
}

// EventPlan is a meetup ready to be stored, with every time in UTC.
type EventPlan struct {
	SeriesID        string
	StartsAt        time.Time
	EndsAt          time.Time
	BookingClosesAt time.Time
	PriceCents      int
	IsPilot         bool
}

// PlanEvent places one meetup of the series on a local date in the city.
// The date must fall on the series weekday and the meetup must start after now.
// A pilot (turma zero) is free.
func PlanEvent(s Series, date time.Time, isPilot bool, priceCents int, now time.Time) (EventPlan, []FieldError) {
	var errs []FieldError
	add := func(field, code string) { errs = append(errs, FieldError{Field: field, Code: code}) }

	loc, err := time.LoadLocation(s.Timezone)
	if err != nil {
		add("date", CodeInvalid)
		return EventPlan{}, errs
	}
	minutes, ok := ParseClock(s.StartTime)
	if !ok {
		add("date", CodeInvalid)
		return EventPlan{}, errs
	}

	starts := time.Date(date.Year(), date.Month(), date.Day(), minutes/60, minutes%60, 0, 0, loc)
	if int(starts.Weekday()) != s.Weekday {
		add("date", CodeWrongWeekday)
	} else if !starts.After(now) {
		add("date", CodeInPast)
	}
	switch {
	case priceCents < 0 || priceCents > MaxPriceCents:
		add("priceCents", CodeOutOfRange)
	case isPilot && priceCents != 0:
		add("priceCents", CodeInvalid)
	}
	if errs != nil {
		return EventPlan{}, errs
	}

	return EventPlan{
		SeriesID:        s.ID,
		StartsAt:        starts.UTC(),
		EndsAt:          starts.Add(time.Duration(s.DurationMinutes) * time.Minute).UTC(),
		BookingClosesAt: starts.Add(-time.Duration(s.BookingCutoffHours) * time.Hour).UTC(),
		PriceCents:      priceCents,
		IsPilot:         isPilot,
	}, nil
}

// Event is a scheduled meetup.
type Event struct {
	ID              string
	SeriesID        string
	CitySlug        string
	CityName        string
	Timezone        string
	VenueName       string
	StartsAt        time.Time
	EndsAt          time.Time
	BookingClosesAt time.Time
	Capacity        int
	PriceCents      int
	Currency        string
	IsPilot         bool
	Status          string
	Bookings        int
}
