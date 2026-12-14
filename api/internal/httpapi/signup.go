package httpapi

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/store"
	"github.com/google/uuid"
)

func (s *Server) ListCities(ctx context.Context, _ ListCitiesRequestObject) (ListCitiesResponseObject, error) {
	cities, err := s.repo.ListOpenCities(ctx)
	if err != nil {
		return nil, err
	}
	out := ListCities200JSONResponse{Cities: make([]City, 0, len(cities))}
	for _, c := range cities {
		out.Cities = append(out.Cities, City{Slug: c.Slug, Name: c.Name, Timezone: c.Timezone, Status: CityStatus(c.Status)})
	}
	return out, nil
}

func (s *Server) ListProfileQuestions(ctx context.Context, req ListProfileQuestionsRequestObject) (ListProfileQuestionsResponseObject, error) {
	switch req.Stage {
	case ProfileStageSignup, ProfileStageBeforeFirstEvent, ProfileStageAfterFirstEvent, ProfileStageAnytime:
	default:
		return ListProfileQuestions400JSONResponse{Code: "unknown_stage", Message: "unknown profile stage"}, nil
	}
	questions, err := s.repo.ListProfileQuestions(ctx, string(req.Stage))
	if err != nil {
		return nil, err
	}
	out := ListProfileQuestions200JSONResponse{Questions: make([]ProfileQuestion, 0, len(questions))}
	for _, q := range questions {
		pq := ProfileQuestion{
			Key:        q.Key,
			AnswerType: AnswerType(q.AnswerType),
			Prompt:     q.Prompt,
			Options:    make([]ProfileOption, 0, len(q.Options)),
		}
		for _, o := range q.Options {
			pq.Options = append(pq.Options, ProfileOption{Value: o.Value, Label: o.Label})
		}
		if q.MaxChoices > 0 {
			n := q.MaxChoices
			pq.MaxChoices = &n
		}
		out.Questions = append(out.Questions, pq)
	}
	return out, nil
}

func (s *Server) Signup(ctx context.Context, req SignupRequestObject) (SignupResponseObject, error) {
	if req.Body == nil {
		return Signup422JSONResponse(validationProblem([]domain.FieldError{{Field: "body", Code: domain.CodeRequired}})), nil
	}
	b := req.Body

	cities, err := s.repo.ListOpenCities(ctx)
	if err != nil {
		return nil, err
	}
	questions, err := s.repo.ListProfileQuestions(ctx, string(ProfileStageSignup))
	if err != nil {
		return nil, err
	}

	in := domain.Signup{
		FirstName: b.FirstName,
		CitySlug:  b.CitySlug,
		BirthDate: b.BirthDate.Time,
		Locale:    string(b.Locale),
		Answers:   map[string][]string{},
	}
	if b.Email != nil {
		in.Email = *b.Email
	}
	if b.Phone != nil {
		in.Phone = *b.Phone
	}
	if b.AcquisitionChannel != nil {
		in.AcquisitionChannel = string(*b.AcquisitionChannel)
	}
	for _, slot := range b.Availability {
		in.Availability = append(in.Availability, domain.AvailabilitySlot{Weekday: slot.Weekday, TimeBand: string(slot.TimeBand)})
	}
	for _, a := range b.Answers {
		in.Answers[a.Key] = append(in.Answers[a.Key], a.Values...)
	}

	signup, fieldErrs := domain.ValidateSignup(in, b.AcceptTerms, cities, questions, s.now())
	if fieldErrs != nil {
		return Signup422JSONResponse(validationProblem(fieldErrs)), nil
	}

	id, err := s.repo.CreateSignup(ctx, signup)
	switch {
	case errors.Is(err, domain.ErrContactTaken):
		return Signup409JSONResponse{Code: "contact_taken", Message: "e-mail or phone already registered"}, nil
	case errors.Is(err, store.ErrUnknownCity):
		return Signup422JSONResponse(validationProblem([]domain.FieldError{{Field: "citySlug", Code: domain.CodeInvalid}})), nil
	case err != nil:
		return nil, err
	}

	uid, err := uuid.Parse(id)
	if err != nil {
		return nil, fmt.Errorf("parse new user id: %w", err)
	}
	status := ""
	for _, c := range cities {
		if c.Slug == signup.CitySlug {
			status = c.Status
		}
	}
	// Log the id only: no name, e-mail or phone in logs.
	s.log.Info("signup", "user_id", id, "city", signup.CitySlug)
	return Signup201JSONResponse{Id: uid, CityStatus: CityStatus(status)}, nil
}

func validationProblem(errs []domain.FieldError) ValidationProblem {
	out := ValidationProblem{Code: "invalid_fields", Errors: make([]FieldError, 0, len(errs))}
	var fields []string
	for _, e := range errs {
		out.Errors = append(out.Errors, FieldError{Field: e.Field, Code: FieldErrorCode(e.Code)})
		fields = append(fields, e.Field)
	}
	out.Message = "invalid fields: " + strings.Join(fields, ", ")
	return out
}
