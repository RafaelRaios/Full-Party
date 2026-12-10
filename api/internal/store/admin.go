package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/store/db"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
)

// parseID turns a text id into a uuid. A malformed id is reported as not found.
func parseID(id string) (pgtype.UUID, error) {
	var u pgtype.UUID
	if err := u.Scan(id); err != nil {
		return u, domain.ErrNotFound
	}
	return u, nil
}

func text(s string) pgtype.Text { return pgtype.Text{String: s, Valid: s != ""} }

func (s *Store) ListSignups(ctx context.Context) ([]domain.SignupSummary, error) {
	rows, err := s.Queries.ListSignups(ctx)
	if err != nil {
		return nil, fmt.Errorf("list signups: %w", err)
	}
	out := make([]domain.SignupSummary, 0, len(rows))
	for _, r := range rows {
		item := domain.SignupSummary{
			ID:                 r.ID.String(),
			FirstName:          r.FirstName,
			Email:              r.Email,
			Phone:              r.Phone,
			CitySlug:           r.CitySlug,
			CityName:           r.CityName,
			CreatedAt:          r.CreatedAt.Time,
			AcquisitionChannel: r.AcquisitionChannel,
			Answers:            map[string][]string{},
		}
		if r.BirthDate.Valid {
			item.BirthDate = r.BirthDate.Time
		}
		var slots []struct {
			Weekday  int    `json:"weekday"`
			TimeBand string `json:"time_band"`
		}
		if err := json.Unmarshal(r.Availability, &slots); err != nil {
			return nil, fmt.Errorf("signup availability: %w", err)
		}
		for _, sl := range slots {
			item.Availability = append(item.Availability, domain.AvailabilitySlot{Weekday: sl.Weekday, TimeBand: sl.TimeBand})
		}
		var answers map[string]json.RawMessage
		if err := json.Unmarshal(r.Answers, &answers); err != nil {
			return nil, fmt.Errorf("signup answers: %w", err)
		}
		for key, raw := range answers {
			values, err := answerValues(raw)
			if err != nil {
				return nil, fmt.Errorf("signup answer %s: %w", key, err)
			}
			item.Answers[key] = values
		}
		out = append(out, item)
	}
	return out, nil
}

// answerValues reads an answer stored by answerJSON: a string or an array.
func answerValues(raw json.RawMessage) ([]string, error) {
	var one string
	if err := json.Unmarshal(raw, &one); err == nil {
		return []string{one}, nil
	}
	var many []string
	if err := json.Unmarshal(raw, &many); err != nil {
		return nil, err
	}
	return many, nil
}

func venueFrom(r db.GetVenueRow) domain.Venue {
	return domain.Venue{
		ID: r.ID.String(),
		VenueInput: domain.VenueInput{
			CitySlug: r.CitySlug, Name: r.Name, Kind: r.Kind,
			Neighborhood: r.Neighborhood, Address: r.Address, Notes: r.Notes,
		},
		CityName: r.CityName,
		Active:   r.Active,
	}
}

func (s *Store) ListVenues(ctx context.Context) ([]domain.Venue, error) {
	rows, err := s.Queries.ListVenues(ctx)
	if err != nil {
		return nil, fmt.Errorf("list venues: %w", err)
	}
	out := make([]domain.Venue, 0, len(rows))
	for _, r := range rows {
		out = append(out, venueFrom(db.GetVenueRow(r)))
	}
	return out, nil
}

func (s *Store) CreateVenue(ctx context.Context, in domain.VenueInput) (domain.Venue, error) {
	id, err := s.Queries.CreateVenue(ctx, db.CreateVenueParams{
		Name: in.Name, Kind: in.Kind, CitySlug: in.CitySlug,
		Neighborhood: text(in.Neighborhood), Address: text(in.Address), Notes: text(in.Notes),
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Venue{}, ErrUnknownCity
	}
	if err != nil {
		return domain.Venue{}, fmt.Errorf("create venue: %w", err)
	}
	row, err := s.Queries.GetVenue(ctx, id)
	if err != nil {
		return domain.Venue{}, fmt.Errorf("read new venue: %w", err)
	}
	return venueFrom(row), nil
}

func seriesFrom(r db.GetSeriesRow) domain.Series {
	return domain.Series{
		ID:                 r.ID.String(),
		CitySlug:           r.CitySlug,
		CityName:           r.CityName,
		Timezone:           r.Timezone,
		Currency:           r.Currency,
		VenueID:            r.VenueID.String(),
		VenueName:          r.VenueName,
		Weekday:            int(r.Weekday),
		StartTime:          domain.FormatClock(int(r.LocalStartTime.Microseconds / int64(time.Minute/time.Microsecond))),
		DurationMinutes:    int(r.DurationMinutes),
		Capacity:           int(r.Capacity),
		BookingCutoffHours: int(r.BookingCutoffHours),
		Status:             r.Status,
	}
}

func (s *Store) ListSeries(ctx context.Context) ([]domain.Series, error) {
	rows, err := s.Queries.ListSeries(ctx)
	if err != nil {
		return nil, fmt.Errorf("list series: %w", err)
	}
	out := make([]domain.Series, 0, len(rows))
	for _, r := range rows {
		out = append(out, seriesFrom(db.GetSeriesRow(r)))
	}
	return out, nil
}

func (s *Store) GetSeries(ctx context.Context, id string) (domain.Series, error) {
	uid, err := parseID(id)
	if err != nil {
		return domain.Series{}, err
	}
	row, err := s.Queries.GetSeries(ctx, uid)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Series{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Series{}, fmt.Errorf("get series: %w", err)
	}
	return seriesFrom(row), nil
}

// CreateSeries stores the weekly slot. It returns domain.ErrSeriesExists when
// the city already has an active slot, and domain.ErrUnknownVenue when the
// venue is not an active venue of that city.
func (s *Store) CreateSeries(ctx context.Context, in domain.SeriesInput) (domain.Series, error) {
	venueID, err := parseID(in.VenueID)
	if err != nil {
		return domain.Series{}, domain.ErrUnknownVenue
	}
	minutes, ok := domain.ParseClock(in.StartTime)
	if !ok {
		return domain.Series{}, fmt.Errorf("start time %q", in.StartTime)
	}
	exists, err := s.Queries.CityHasActiveSeries(ctx, in.CitySlug)
	if err != nil {
		return domain.Series{}, fmt.Errorf("check series: %w", err)
	}
	if exists {
		return domain.Series{}, domain.ErrSeriesExists
	}
	id, err := s.Queries.CreateSeries(ctx, db.CreateSeriesParams{
		Weekday:            int16(in.Weekday),
		LocalStartTime:     pgtype.Time{Microseconds: int64(minutes) * int64(time.Minute/time.Microsecond), Valid: true},
		DurationMinutes:    int32(in.DurationMinutes),
		BookingCutoffHours: int32(in.BookingCutoffHours),
		Capacity:           int32(in.Capacity),
		VenueID:            venueID,
		CitySlug:           in.CitySlug,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Series{}, domain.ErrUnknownVenue
	}
	if err != nil {
		return domain.Series{}, fmt.Errorf("create series: %w", err)
	}
	row, err := s.Queries.GetSeries(ctx, id)
	if err != nil {
		return domain.Series{}, fmt.Errorf("read new series: %w", err)
	}
	return seriesFrom(row), nil
}

func eventFrom(r db.GetEventRow) domain.Event {
	return domain.Event{
		ID:              r.ID.String(),
		SeriesID:        r.SeriesID.String(),
		CitySlug:        r.CitySlug,
		CityName:        r.CityName,
		Timezone:        r.Timezone,
		VenueName:       r.VenueName,
		StartsAt:        r.StartsAt.Time.UTC(),
		EndsAt:          r.EndsAt.Time.UTC(),
		BookingClosesAt: r.BookingClosesAt.Time.UTC(),
		Capacity:        int(r.Capacity),
		PriceCents:      int(r.PriceCents),
		Currency:        r.Currency,
		IsPilot:         r.IsPilot,
		Status:          r.Status,
		Bookings:        int(r.Bookings),
	}
}

func ts(t time.Time) pgtype.Timestamptz { return pgtype.Timestamptz{Time: t, Valid: true} }

// CreateEvent stores the meetup, open for bookings. It returns
// domain.ErrEventExists when the series already has one at that time.
func (s *Store) CreateEvent(ctx context.Context, p domain.EventPlan) (domain.Event, error) {
	seriesID, err := parseID(p.SeriesID)
	if err != nil {
		return domain.Event{}, err
	}
	id, err := s.Queries.CreateEvent(ctx, db.CreateEventParams{
		StartsAt:        ts(p.StartsAt),
		EndsAt:          ts(p.EndsAt),
		BookingClosesAt: ts(p.BookingClosesAt),
		PriceCents:      int32(p.PriceCents),
		IsPilot:         p.IsPilot,
		SeriesID:        seriesID,
	})
	var pgErr *pgconn.PgError
	switch {
	case errors.As(err, &pgErr) && pgErr.Code == "23505":
		return domain.Event{}, domain.ErrEventExists
	case errors.Is(err, pgx.ErrNoRows):
		return domain.Event{}, domain.ErrNotFound
	case err != nil:
		return domain.Event{}, fmt.Errorf("create event: %w", err)
	}
	row, err := s.Queries.GetEvent(ctx, id)
	if err != nil {
		return domain.Event{}, fmt.Errorf("read new event: %w", err)
	}
	return eventFrom(row), nil
}

// ListEvents returns the meetups starting at or after since, soonest first.
func (s *Store) ListEvents(ctx context.Context, since time.Time) ([]domain.Event, error) {
	rows, err := s.Queries.ListEvents(ctx, ts(since))
	if err != nil {
		return nil, fmt.Errorf("list events: %w", err)
	}
	out := make([]domain.Event, 0, len(rows))
	for _, r := range rows {
		out = append(out, eventFrom(db.GetEventRow(r)))
	}
	return out, nil
}
