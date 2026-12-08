// Package httpapi implements the HTTP handlers defined in openapi.yaml.
package httpapi

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
)

// Repository is what the handlers need from the database. The store package
// implements it; tests use a fake.
type Repository interface {
	Ping(ctx context.Context) error
}

type Server struct {
	cfg  config.Config
	repo Repository
	log  *slog.Logger
}

func New(cfg config.Config, repo Repository, log *slog.Logger) *Server {
	return &Server{cfg: cfg, repo: repo, log: log}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	h := HandlerFromMux(NewStrictHandler(s, nil), mux)
	return s.origin(h)
}

// origin rejects state-changing requests whose Origin header is not WEB_ORIGIN.
// CORS headers are sent only in development: in production the front end and
// the API share one address (Cloudflare Pages proxies /api), so CORS is unused.
func (s *Server) origin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.cfg.Production && s.cfg.WebOrigin != "" {
			w.Header().Set("Access-Control-Allow-Origin", s.cfg.WebOrigin)
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
			w.Header().Add("Vary", "Origin")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		if mutating(r.Method) && s.cfg.WebOrigin != "" && r.Header.Get("Origin") != s.cfg.WebOrigin {
			http.Error(w, "origin not allowed", http.StatusForbidden)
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
