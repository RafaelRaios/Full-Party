package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/store/db"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
)

// ErrUnknownCity means the city does not exist or is paused.
var ErrUnknownCity = errors.New("unknown or paused city")

func (s *Store) ListOpenCities(ctx context.Context) ([]domain.City, error) {
	rows, err := s.Queries.ListOpenCities(ctx)
	if err != nil {
		return nil, fmt.Errorf("list cities: %w", err)
	}
	cities := make([]domain.City, 0, len(rows))
	for _, r := range rows {
		cities = append(cities, domain.City{Slug: r.Slug, Name: r.Name, Timezone: r.Timezone, Status: r.Status})
	}
	return cities, nil
}

type optionRow struct {
	Value string            `json:"value"`
	Label map[string]string `json:"label"`
}

func (s *Store) ListProfileQuestions(ctx context.Context, stage string) ([]domain.ProfileQuestion, error) {
	rows, err := s.Queries.ListProfileQuestions(ctx, stage)
	if err != nil {
		return nil, fmt.Errorf("list profile questions: %w", err)
	}
	questions := make([]domain.ProfileQuestion, 0, len(rows))
	for _, r := range rows {
		q := domain.ProfileQuestion{Key: r.Key, AnswerType: r.AnswerType}
		if err := json.Unmarshal(r.Prompt, &q.Prompt); err != nil {
			return nil, fmt.Errorf("question %s prompt: %w", r.Key, err)
		}
		var opts []optionRow
		if len(r.Options) > 0 {
			if err := json.Unmarshal(r.Options, &opts); err != nil {
				return nil, fmt.Errorf("question %s options: %w", r.Key, err)
			}
		}
		for _, o := range opts {
			q.Options = append(q.Options, domain.ProfileOption{Value: o.Value, Label: o.Label})
		}
		if r.MaxChoices.Valid {
			q.MaxChoices = int(r.MaxChoices.Int16)
		}
		questions = append(questions, q)
	}
	return questions, nil
}

// CreateSignup stores the person, availability, answers, consents and
// acquisition channel in one transaction, and returns the new user id.
func (s *Store) CreateSignup(ctx context.Context, in domain.Signup) (id string, err error) {
	tx, err := s.Pool.Begin(ctx)
	if err != nil {
		return "", fmt.Errorf("begin: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback(ctx)
		}
	}()
	q := s.Queries.WithTx(tx)

	userID, err := q.CreateUser(ctx, db.CreateUserParams{
		Email:     pgtype.Text{String: in.Email, Valid: in.Email != ""},
		PhoneE164: pgtype.Text{String: in.Phone, Valid: in.Phone != ""},
		FirstName: in.FirstName,
		BirthDate: pgtype.Date{Time: in.BirthDate, Valid: true},
		Locale:    in.Locale,
		CitySlug:  in.CitySlug,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrUnknownCity
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return "", domain.ErrContactTaken
	}
	if err != nil {
		return "", fmt.Errorf("create user: %w", err)
	}

	for _, slot := range in.Availability {
		if err = q.AddAvailability(ctx, db.AddAvailabilityParams{
			UserID: userID, Weekday: int16(slot.Weekday), TimeBand: slot.TimeBand,
		}); err != nil {
			return "", fmt.Errorf("add availability: %w", err)
		}
	}

	for key, values := range in.Answers {
		value, err := answerJSON(values)
		if err != nil {
			return "", err
		}
		n, err := q.AddProfileAnswer(ctx, db.AddProfileAnswerParams{UserID: userID, Key: key, Value: value})
		if err != nil {
			return "", fmt.Errorf("add answer %s: %w", key, err)
		}
		if n != 1 {
			return "", fmt.Errorf("add answer %s: unknown question", key)
		}
	}

	for _, kind := range []string{"terms", "privacy"} {
		if err = q.AddConsent(ctx, db.AddConsentParams{UserID: userID, Kind: kind, PolicyVersion: domain.PolicyVersion}); err != nil {
			return "", fmt.Errorf("add consent: %w", err)
		}
	}

	if in.AcquisitionChannel != "" {
		if err = q.AddAcquisition(ctx, db.AddAcquisitionParams{UserID: userID, Channel: in.AcquisitionChannel}); err != nil {
			return "", fmt.Errorf("add acquisition: %w", err)
		}
	}

	if err = tx.Commit(ctx); err != nil {
		return "", fmt.Errorf("commit: %w", err)
	}
	return userID.String(), nil
}

// answerJSON stores one value as a JSON string and several as a JSON array.
func answerJSON(values []string) ([]byte, error) {
	if len(values) == 1 {
		return json.Marshal(values[0])
	}
	return json.Marshal(values)
}
