package domain

import (
	"errors"
	"net/mail"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

// PolicyVersion identifies the terms of use and privacy policy accepted at
// signup. Bump it when either document changes.
const PolicyVersion = "2026-12-draft"

// MinAge is the legal minimum. The audience is 20 to 35, but older or
// younger adults are not turned away at signup.
const MinAge = 18

const maxNameLength = 80

// ErrContactTaken means the e-mail or phone is already registered.
var ErrContactTaken = errors.New("contact already registered")

type City struct {
	Slug     string
	Name     string
	Timezone string
	Status   string // planned, validating, live
}

type ProfileOption struct {
	Value string
	Label map[string]string
}

type ProfileQuestion struct {
	Key        string
	AnswerType string // single, multi, scale
	Prompt     map[string]string
	Options    []ProfileOption
	MaxChoices int // 0 = no limit
}

type AvailabilitySlot struct {
	Weekday  int
	TimeBand string
}

// Signup is a validated, normalized signup ready to be stored.
type Signup struct {
	FirstName          string
	Email              string // lower case, or empty
	Phone              string // E.164, or empty
	CitySlug           string
	BirthDate          time.Time
	Availability       []AvailabilitySlot
	Answers            map[string][]string
	AcquisitionChannel string // optional
	Locale             string
}

type FieldError struct {
	Field string
	Code  string
}

const (
	CodeRequired      = "required"
	CodeInvalid       = "invalid"
	CodeTooLong       = "too_long"
	CodeTooYoung      = "too_young"
	CodeUnknownOption = "unknown_option"
	CodeTooMany       = "too_many"
	CodeMustAccept    = "must_accept"
)

var (
	e164      = regexp.MustCompile(`^\+[1-9][0-9]{7,14}$`)
	timeBands = []string{"morning", "afternoon", "evening_early", "evening_late"}
	channels  = []string{"poster", "reddit", "instagram", "facebook", "tiktok",
		"message_group", "friend", "venue", "paid_ads", "search", "other"}
	locales = []string{"pt-BR", "en-US"}
)

// NormalizePhone strips spaces, dots, dashes and parentheses. The result is
// valid only if it is in E.164 form (+ and country code).
func NormalizePhone(s string) string {
	return strings.Map(func(r rune) rune {
		switch r {
		case ' ', '-', '.', '(', ')':
			return -1
		}
		return r
	}, strings.TrimSpace(s))
}

// ValidateSignup checks the request against the open cities and the signup
// questions, and returns the normalized signup or the field errors.
func ValidateSignup(in Signup, acceptTerms bool, cities []City, questions []ProfileQuestion, today time.Time) (Signup, []FieldError) {
	var errs []FieldError
	add := func(field, code string) { errs = append(errs, FieldError{Field: field, Code: code}) }

	in.FirstName = strings.Join(strings.Fields(in.FirstName), " ")
	switch {
	case in.FirstName == "":
		add("firstName", CodeRequired)
	case utf8.RuneCountInString(in.FirstName) > maxNameLength:
		add("firstName", CodeTooLong)
	}

	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	in.Phone = NormalizePhone(in.Phone)
	if in.Email == "" && in.Phone == "" {
		add("contact", CodeRequired)
	}
	if in.Email != "" {
		addr, err := mail.ParseAddress(in.Email)
		if err != nil || addr.Address != in.Email || !strings.Contains(in.Email[strings.LastIndex(in.Email, "@"):], ".") {
			add("email", CodeInvalid)
		}
	}
	if in.Phone != "" && !e164.MatchString(in.Phone) {
		add("phone", CodeInvalid)
	}

	if !slices.ContainsFunc(cities, func(c City) bool { return c.Slug == in.CitySlug }) {
		add("citySlug", CodeInvalid)
	}

	switch {
	case in.BirthDate.IsZero():
		add("birthDate", CodeRequired)
	case in.BirthDate.After(today):
		add("birthDate", CodeInvalid)
	case Age(in.BirthDate, today) < MinAge:
		add("birthDate", CodeTooYoung)
	case Age(in.BirthDate, today) > 120:
		add("birthDate", CodeInvalid)
	}

	if len(in.Availability) == 0 {
		add("availability", CodeRequired)
	}
	seen := map[AvailabilitySlot]bool{}
	slots := in.Availability[:0:0]
	for _, s := range in.Availability {
		if s.Weekday < 0 || s.Weekday > 6 || !slices.Contains(timeBands, s.TimeBand) {
			add("availability", CodeInvalid)
			break
		}
		if !seen[s] {
			seen[s] = true
			slots = append(slots, s)
		}
	}
	in.Availability = slots

	answers := map[string][]string{}
	for _, q := range questions {
		field := "answers." + q.Key
		values := dedupe(in.Answers[q.Key])
		if len(values) == 0 {
			add(field, CodeRequired)
			continue
		}
		if q.AnswerType != "multi" && len(values) > 1 {
			add(field, CodeTooMany)
			continue
		}
		if q.MaxChoices > 0 && len(values) > q.MaxChoices {
			add(field, CodeTooMany)
			continue
		}
		known := true
		for _, v := range values {
			if !slices.ContainsFunc(q.Options, func(o ProfileOption) bool { return o.Value == v }) {
				known = false
			}
		}
		if !known {
			add(field, CodeUnknownOption)
			continue
		}
		answers[q.Key] = values
	}
	for key := range in.Answers {
		if !slices.ContainsFunc(questions, func(q ProfileQuestion) bool { return q.Key == key }) {
			add("answers."+key, CodeUnknownOption)
		}
	}
	in.Answers = answers

	if in.AcquisitionChannel != "" && !slices.Contains(channels, in.AcquisitionChannel) {
		add("acquisitionChannel", CodeInvalid)
	}
	if !slices.Contains(locales, in.Locale) {
		add("locale", CodeInvalid)
	}
	if !acceptTerms {
		add("acceptTerms", CodeMustAccept)
	}

	if len(errs) > 0 {
		return Signup{}, errs
	}
	return in, nil
}

// Age in whole years on the given day.
func Age(birth, today time.Time) int {
	years := today.Year() - birth.Year()
	if today.Month() < birth.Month() || (today.Month() == birth.Month() && today.Day() < birth.Day()) {
		years--
	}
	return years
}

func dedupe(values []string) []string {
	var out []string
	for _, v := range values {
		v = strings.TrimSpace(v)
		if v != "" && !slices.Contains(out, v) {
			out = append(out, v)
		}
	}
	return out
}
