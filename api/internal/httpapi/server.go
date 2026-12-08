package httpapi

import (
	"log/slog"
	"net/http"
	"strings"

	"github.com/RafaelRaios/Full-Party/api/internal/config"
	"github.com/RafaelRaios/Full-Party/api/internal/store"
)

type Server struct {
	cfg   config.Config
	store *store.Store
	log   *slog.Logger
}

func New(cfg config.Config, st *store.Store, log *slog.Logger) *Server {
	return &Server{cfg: cfg, store: st, log: log}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	h := HandlerFromMux(NewStrictHandler(s, nil), mux)
	return s.origin(h)
}

func (s *Server) origin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.cfg.WebOrigin != "" {
			w.Header().Set("Access-Control-Allow-Origin", s.cfg.WebOrigin)
			w.Header().Set("Vary", "Origin")
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Method != http.MethodOptions {
			origin := r.Header.Get("Origin")
			if origin != "" && s.cfg.WebOrigin != "" && !originAllowed(origin, s.cfg.WebOrigin) {
				http.Error(w, "origin not allowed", http.StatusForbidden)
				return
			}
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func originAllowed(origin, allowed string) bool {
	return strings.TrimRight(origin, "/") == strings.TrimRight(allowed, "/")
}
