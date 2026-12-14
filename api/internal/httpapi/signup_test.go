package httpapi_test

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"testing"

	"github.com/RafaelRaios/Full-Party/api/internal/domain"
	"github.com/RafaelRaios/Full-Party/api/internal/httpapi"
)

func TestListCities(t *testing.T) {
	rec := do(newHandler(t, devConfig(), &fakeRepo{}), http.MethodGet, "/cities", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d", rec.Code)
	}
	var body httpapi.CityList
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Cities) != 2 || body.Cities[0].Slug != "sao-paulo" || body.Cities[1].Status != httpapi.CityStatusPlanned {
		t.Fatalf("unexpected cities %+v", body.Cities)
	}
}

func TestListProfileQuestions(t *testing.T) {
	rec := do(newHandler(t, devConfig(), &fakeRepo{}), http.MethodGet, "/profile-questions/signup", "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d", rec.Code)
	}
	var body httpapi.ProfileQuestionList
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Questions) != 2 {
		t.Fatalf("want 2 questions, got %d", len(body.Questions))
	}
	multi := body.Questions[1]
	if multi.MaxChoices == nil || *multi.MaxChoices != 2 || multi.Prompt["en-US"] != "Styles?" {
		t.Fatalf("unexpected question %+v", multi)
	}
	if body.Questions[0].MaxChoices != nil {
		t.Fatal("maxChoices must be absent when there is no limit")
	}
}

func TestListProfileQuestionsRejectsUnknownStage(t *testing.T) {
	rec := do(newHandler(t, devConfig(), &fakeRepo{}), http.MethodGet, "/profile-questions/nope", "", nil)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status %d", rec.Code)
	}
}

const validBody = `{
  "firstName": "Ana",
  "email": "Ana@Example.com",
  "citySlug": "rio-de-janeiro",
  "birthDate": "1998-05-20",
  "availability": [{"weekday": 4, "timeBand": "evening_early"}],
  "answers": [
    {"key": "board_game_experience", "values": ["casual"]},
    {"key": "game_styles", "values": ["party", "cards"]}
  ],
  "acquisitionChannel": "instagram",
  "locale": "pt-BR",
  "acceptTerms": true
}`

func TestSignupCreated(t *testing.T) {
	repo := &fakeRepo{}
	body := validBody
	rec := do(newHandler(t, devConfig(), repo), http.MethodPost, "/signup", webOrigin, &body)
	if rec.Code != http.StatusCreated {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	var resp httpapi.SignupResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	if resp.CityStatus != httpapi.CityStatusPlanned || resp.Id.String() == "" {
		t.Fatalf("unexpected response %+v", resp)
	}
	if len(repo.created) != 1 {
		t.Fatalf("created %d signups", len(repo.created))
	}
	got := repo.created[0]
	if got.Email != "ana@example.com" || got.AcquisitionChannel != "instagram" || len(got.Answers["game_styles"]) != 2 {
		t.Fatalf("unexpected stored signup %+v", got)
	}
}

func TestSignupValidationErrors(t *testing.T) {
	body := `{
	  "firstName": "",
	  "citySlug": "santa-monica",
	  "birthDate": "2010-01-01",
	  "availability": [],
	  "answers": [{"key": "game_styles", "values": ["party", "strategy", "cards"]}],
	  "locale": "pt-BR",
	  "acceptTerms": false
	}`
	repo := &fakeRepo{}
	rec := do(newHandler(t, devConfig(), repo), http.MethodPost, "/signup", webOrigin, &body)
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	var problem httpapi.ValidationProblem
	if err := json.Unmarshal(rec.Body.Bytes(), &problem); err != nil {
		t.Fatal(err)
	}
	for _, want := range []httpapi.FieldError{
		{Field: "firstName", Code: httpapi.FieldErrorCodeRequired},
		{Field: "contact", Code: httpapi.FieldErrorCodeRequired},
		{Field: "citySlug", Code: httpapi.FieldErrorCodeInvalid},
		{Field: "birthDate", Code: httpapi.FieldErrorCodeTooYoung},
		{Field: "availability", Code: httpapi.FieldErrorCodeRequired},
		{Field: "answers.board_game_experience", Code: httpapi.FieldErrorCodeRequired},
		{Field: "answers.game_styles", Code: httpapi.FieldErrorCodeTooMany},
		{Field: "acceptTerms", Code: httpapi.FieldErrorCodeMustAccept},
	} {
		if !slices.Contains(problem.Errors, want) {
			t.Errorf("missing %+v in %+v", want, problem.Errors)
		}
	}
	if len(repo.created) != 0 {
		t.Fatal("invalid signup must not be stored")
	}
}

func TestSignupContactTaken(t *testing.T) {
	body := validBody
	rec := do(newHandler(t, devConfig(), &fakeRepo{createErr: domain.ErrContactTaken}), http.MethodPost, "/signup", webOrigin, &body)
	if rec.Code != http.StatusConflict {
		t.Fatalf("status %d", rec.Code)
	}
}

func TestSignupStoreFailureIs500WithoutDetails(t *testing.T) {
	body := validBody
	rec := do(newHandler(t, devConfig(), &fakeRepo{createErr: errors.New("connection reset")}), http.MethodPost, "/signup", webOrigin, &body)
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status %d", rec.Code)
	}
	var problem httpapi.Problem
	_ = json.Unmarshal(rec.Body.Bytes(), &problem)
	if problem.Code != "internal" || problem.Message != "internal error" {
		t.Fatalf("leaked details: %+v", problem)
	}
}

func TestSignupMalformedJSON(t *testing.T) {
	body := `{"firstName": `
	rec := do(newHandler(t, devConfig(), &fakeRepo{}), http.MethodPost, "/signup", webOrigin, &body)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status %d", rec.Code)
	}
}

func TestSignupRejectsForeignOrigin(t *testing.T) {
	body := validBody
	repo := &fakeRepo{}
	rec := do(newHandler(t, devConfig(), repo), http.MethodPost, "/signup", "https://evil.example", &body)
	if rec.Code != http.StatusForbidden || len(repo.created) != 0 {
		t.Fatalf("status %d, created %d", rec.Code, len(repo.created))
	}
}
