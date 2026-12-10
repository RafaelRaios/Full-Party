package httpapi

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/store"
	"github.com/google/uuid"
)

// eventsLookBack keeps last month's meetups in the admin list, for feedback.
const eventsLookBack = 30 * 24 * time.Hour

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func value(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

func parseUUID(id string) (uuid.UUID, error) {
	u, err := uuid.Parse(id)
	if err != nil {
		return uuid.UUID{}, fmt.Errorf("parse id %q: %w", id, err)
	}
	return u, nil
}

func (s *Server) AdminListSignups(ctx context.Context, _ AdminListSignupsRequestObject) (AdminListSignupsResponseObject, error) {
	rows, err := s.repo.ListSignups(ctx)
	if err != nil {
		return nil, err
	}
	today := s.now()
	out := AdminListSignups200JSONResponse{Signups: make([]SignupSummary, 0, len(rows))}
	for _, r := range rows {
		id, err := parseUUID(r.ID)
		if err != nil {
			return nil, err
		}
		item := SignupSummary{
			Id:           id,
			FirstName:    r.FirstName,
			Email:        optional(r.Email),
			Phone:        optional(r.Phone),
			CitySlug:     r.CitySlug,
			CityName:     r.CityName,
			CreatedAt:    r.CreatedAt.UTC(),
			Availability: make([]AvailabilitySlot, 0, len(r.Availability)),
			Answers:      make([]ProfileAnswer, 0, len(r.Answers)),
		}
		if !r.BirthDate.IsZero() {
			age := domain.Age(r.BirthDate, today)
			item.Age = &age
		}
		if r.AcquisitionChannel != "" {
			ch := AcquisitionChannel(r.AcquisitionChannel)
			item.AcquisitionChannel = &ch
		}
		for _, slot := range r.Availability {
			item.Availability = append(item.Availability, AvailabilitySlot{Weekday: slot.Weekday, TimeBand: TimeBand(slot.TimeBand)})
		}
		keys := make([]string, 0, len(r.Answers))
		for k := range r.Answers {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			item.Answers = append(item.Answers, ProfileAnswer{Key: k, Values: r.Answers[k]})
		}
		out.Signups = append(out.Signups, item)
	}
	return out, nil
}

func venueOut(v domain.Venue) (Venue, error) {
	id, err := parseUUID(v.ID)
	if err != nil {
		return Venue{}, err
	}
	return Venue{
		Id: id, CitySlug: v.CitySlug, CityName: v.CityName, Name: v.Name, Kind: VenueKind(v.Kind),
		Neighborhood: optional(v.Neighborhood), Address: optional(v.Address), Notes: optional(v.Notes),
		Active: v.Active,
	}, nil
}

func (s *Server) AdminListVenues(ctx context.Context, _ AdminListVenuesRequestObject) (AdminListVenuesResponseObject, error) {
	venues, err := s.repo.ListVenues(ctx)
	if err != nil {
		return nil, err
	}
	out := AdminListVenues200JSONResponse{Venues: make([]Venue, 0, len(venues))}
	for _, v := range venues {
		item, err := venueOut(v)
		if err != nil {
			return nil, err
		}
		out.Venues = append(out.Venues, item)
	}
	return out, nil
}

func (s *Server) AdminCreateVenue(ctx context.Context, req AdminCreateVenueRequestObject) (AdminCreateVenueResponseObject, error) {
	if req.Body == nil {
		return AdminCreateVenue422JSONResponse(validationProblem([]domain.FieldError{{Field: "body", Code: domain.CodeRequired}})), nil
	}
	cities, err := s.repo.ListOpenCities(ctx)
	if err != nil {
		return nil, err
	}
	b := req.Body
	in, fieldErrs := domain.ValidateVenue(domain.VenueInput{
		CitySlug: b.CitySlug, Name: b.Name, Kind: string(b.Kind),
		Neighborhood: value(b.Neighborhood), Address: value(b.Address), Notes: value(b.Notes),
	}, cities)
	if fieldErrs != nil {
		return AdminCreateVenue422JSONResponse(validationProblem(fieldErrs)), nil
	}
	venue, err := s.repo.CreateVenue(ctx, in)
	if errors.Is(err, store.ErrUnknownCity) {
		return AdminCreateVenue422JSONResponse(validationProblem([]domain.FieldError{{Field: "citySlug", Code: domain.CodeInvalid}})), nil
	}
	if err != nil {
		return nil, err
	}
	out, err := venueOut(venue)
	if err != nil {
		return nil, err
	}
	s.log.Info("admin created venue", "venue_id", venue.ID, "city", venue.CitySlug)
	return AdminCreateVenue201JSONResponse(out), nil
}

func seriesOut(v domain.Series) (Series, error) {
	id, err := parseUUID(v.ID)
	if err != nil {
		return Series{}, err
	}
	venueID, err := parseUUID(v.VenueID)
	if err != nil {
		return Series{}, err
	}
	return Series{
		Id: id, CitySlug: v.CitySlug, CityName: v.CityName, Timezone: v.Timezone, Currency: v.Currency,
		VenueId: venueID, VenueName: v.VenueName, Weekday: v.Weekday, StartTime: v.StartTime,
		DurationMinutes: v.DurationMinutes, Capacity: v.Capacity, BookingCutoffHours: v.BookingCutoffHours,
		Status: SeriesStatus(v.Status),
	}, nil
}

func (s *Server) AdminListSeries(ctx context.Context, _ AdminListSeriesRequestObject) (AdminListSeriesResponseObject, error) {
	series, err := s.repo.ListSeries(ctx)
	if err != nil {
		return nil, err
	}
	out := AdminListSeries200JSONResponse{Series: make([]Series, 0, len(series))}
	for _, v := range series {
		item, err := seriesOut(v)
		if err != nil {
			return nil, err
		}
		out.Series = append(out.Series, item)
	}
	return out, nil
}

func (s *Server) AdminCreateSeries(ctx context.Context, req AdminCreateSeriesRequestObject) (AdminCreateSeriesResponseObject, error) {
	if req.Body == nil {
		return AdminCreateSeries422JSONResponse(validationProblem([]domain.FieldError{{Field: "body", Code: domain.CodeRequired}})), nil
	}
	cities, err := s.repo.ListOpenCities(ctx)
	if err != nil {
		return nil, err
	}
	b := req.Body
	in := domain.SeriesInput{
		CitySlug: b.CitySlug, VenueID: b.VenueId.String(), Weekday: b.Weekday, StartTime: b.StartTime,
		DurationMinutes: b.DurationMinutes, Capacity: b.Capacity, BookingCutoffHours: b.BookingCutoffHours,
	}
	if fieldErrs := domain.ValidateSeries(in, cities); fieldErrs != nil {
		return AdminCreateSeries422JSONResponse(validationProblem(fieldErrs)), nil
	}
	series, err := s.repo.CreateSeries(ctx, in)
	switch {
	case errors.Is(err, domain.ErrSeriesExists):
		return AdminCreateSeries409JSONResponse{Code: "series_exists", Message: "the city already has an active weekly slot"}, nil
	case errors.Is(err, domain.ErrUnknownVenue):
		return AdminCreateSeries422JSONResponse(validationProblem([]domain.FieldError{{Field: "venueId", Code: domain.CodeInvalid}})), nil
	case err != nil:
		return nil, err
	}
	out, err := seriesOut(series)
	if err != nil {
		return nil, err
	}
	s.log.Info("admin created series", "series_id", series.ID, "city", series.CitySlug)
	return AdminCreateSeries201JSONResponse(out), nil
}

func eventOut(e domain.Event) (Event, error) {
	id, err := parseUUID(e.ID)
	if err != nil {
		return Event{}, err
	}
	seriesID, err := parseUUID(e.SeriesID)
	if err != nil {
		return Event{}, err
	}
	return Event{
		Id: id, SeriesId: seriesID, CitySlug: e.CitySlug, CityName: e.CityName, Timezone: e.Timezone,
		VenueName: e.VenueName, StartsAt: e.StartsAt, EndsAt: e.EndsAt, BookingClosesAt: e.BookingClosesAt,
		Capacity: e.Capacity, PriceCents: e.PriceCents, Currency: e.Currency, IsPilot: e.IsPilot,
		Status: EventStatus(e.Status), Bookings: e.Bookings,
	}, nil
}

func (s *Server) AdminCreateEvent(ctx context.Context, req AdminCreateEventRequestObject) (AdminCreateEventResponseObject, error) {
	if req.Body == nil {
		return AdminCreateEvent422JSONResponse(validationProblem([]domain.FieldError{{Field: "body", Code: domain.CodeRequired}})), nil
	}
	series, err := s.repo.GetSeries(ctx, req.SeriesId.String())
	if errors.Is(err, domain.ErrNotFound) {
		return AdminCreateEvent404JSONResponse{Code: "not_found", Message: "unknown series"}, nil
	}
	if err != nil {
		return nil, err
	}
	b := req.Body
	plan, fieldErrs := domain.PlanEvent(series, b.Date.Time, b.IsPilot, b.PriceCents, s.now())
	if fieldErrs != nil {
		return AdminCreateEvent422JSONResponse(validationProblem(fieldErrs)), nil
	}
	event, err := s.repo.CreateEvent(ctx, plan)
	switch {
	case errors.Is(err, domain.ErrEventExists):
		return AdminCreateEvent409JSONResponse{Code: "event_exists", Message: "the series already has a meetup at that time"}, nil
	case errors.Is(err, domain.ErrNotFound):
		return AdminCreateEvent404JSONResponse{Code: "not_found", Message: "unknown series"}, nil
	case err != nil:
		return nil, err
	}
	out, err := eventOut(event)
	if err != nil {
		return nil, err
	}
	s.log.Info("admin created event", "event_id", event.ID, "series_id", event.SeriesID)
	return AdminCreateEvent201JSONResponse(out), nil
}

func (s *Server) AdminListEvents(ctx context.Context, _ AdminListEventsRequestObject) (AdminListEventsResponseObject, error) {
	events, err := s.repo.ListEvents(ctx, s.now().Add(-eventsLookBack))
	if err != nil {
		return nil, err
	}
	out := AdminListEvents200JSONResponse{Events: make([]Event, 0, len(events))}
	for _, e := range events {
		item, err := eventOut(e)
		if err != nil {
			return nil, err
		}
		out.Events = append(out.Events, item)
	}
	return out, nil
}
