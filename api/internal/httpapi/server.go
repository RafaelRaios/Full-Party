// Package httpapi implements the HTTP handlers defined in openapi.yaml.
package httpapi

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
	"github.com/RafaelRaios/Full-Party/api/internal/domain"
)

// Repository is what the handlers need from the database. The store package
// implements it; tests use a fake.
type Repository interface {
	Ping(ctx context.Context) error
	ListOpenCities(ctx context.Context) ([]domain.City, error)
	ListProfileQuestions(ctx context.Context, stage string) ([]domain.ProfileQuestion, error)
	CreateSignup(ctx context.Context, in domain.Signup) (id string, err error)

	ListSignups(ctx context.Context) ([]domain.SignupSummary, error)
	ListVenues(ctx context.Context) ([]domain.Venue, error)
	CreateVenue(ctx context.Context, in domain.VenueInput) (domain.Venue, error)
	ListSeries(ctx context.Context) ([]domain.Series, error)
	GetSeries(ctx context.Context, id string) (domain.Series, error)
	CreateSeries(ctx context.Context, in domain.SeriesInput) (domain.Series, error)
	CreateEvent(ctx context.Context, plan domain.EventPlan) (domain.Event, error)
	ListEvents(ctx context.Context, since time.Time) ([]domain.Event, error)
}

type Server struct {
	cfg  config.Config
	repo Repository
	log  *slog.Logger
	now  func() time.Time
}

func New(cfg config.Config, repo Repository, log *slog.Logger) *Server {
	return &Server{cfg: cfg, repo: repo, log: log, now: time.Now}
}

// WithClock replaces the clock, for tests that depend on today's date.
func (s *Server) WithClock(now func() time.Time) *Server {
	s.now = now
	return s
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	strict := NewStrictHandlerWithOptions(s, nil, StrictHTTPServerOptions{
		RequestErrorHandlerFunc: func(w http.ResponseWriter, _ *http.Request, err error) {
			writeProblem(w, http.StatusBadRequest, "bad_request", err.Error())
		},
		ResponseErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
			s.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
			writeProblem(w, http.StatusInternalServerError, "internal", "internal error")
		},
	})
	h := HandlerWithOptions(strict, StdHTTPServerOptions{
		BaseRouter: mux,
		ErrorHandlerFunc: func(w http.ResponseWriter, _ *http.Request, err error) {
			writeProblem(w, http.StatusBadRequest, "bad_request", err.Error())
		},
	})
	return s.origin(s.admin(h))
}

func writeProblem(w http.ResponseWriter, status int, code, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(Problem{Code: code, Message: message})
}

// origin rejects state-changing requests whose Origin header is not WEB_ORIGIN.
// CORS headers are sent only in development: once deployed (demo or production)
// the front end and the API share one address (a Cloudflare Worker proxies /api),
// so CORS is unused.
func (s *Server) origin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.cfg.Deployed && s.cfg.WebOrigin != "" {
			w.Header().Set("Access-Control-Allow-Origin", s.cfg.WebOrigin)
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
			w.Header().Add("Vary", "Origin")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		if mutating(r.Method) && s.cfg.WebOrigin != "" && r.Header.Get("Origin") != s.cfg.WebOrigin {
			writeProblem(w, http.StatusForbidden, "origin_not_allowed", "origin not allowed")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func mutating(method string) bool {
	switch method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return false
	}
	return true
}

// admin guards every /admin/ path with the ADMIN_TOKEN bearer token. Without a
// configured token the admin area does not exist (404). The comparison runs in
// constant time over hashes, so neither the token nor its length leaks.
func (s *Server) admin(next http.Handler) http.Handler {
	want := sha256.Sum256([]byte(s.cfg.AdminToken))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, "/admin/") {
			next.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if s.cfg.AdminToken == "" {
			writeProblem(w, http.StatusNotFound, "not_found", "not found")
			return
		}
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		got := sha256.Sum256([]byte(token))
		if !ok || subtle.ConstantTimeCompare(got[:], want[:]) != 1 {
			writeProblem(w, http.StatusUnauthorized, "unauthorized", "admin token required")
			return
		}
		next.ServeHTTP(w, r)
	})
}
