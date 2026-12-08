package httpapi

import (
	"context"
)

func (s *Server) GetHealthz(ctx context.Context, _ GetHealthzRequestObject) (GetHealthzResponseObject, error) {
	body := Health{
		Status:   HealthStatusOk,
		App:      s.cfg.AppName,
		Database: HealthDatabaseUp,
	}
	if err := s.store.Ping(ctx); err != nil {
		s.log.Error("health database ping failed", "err", err)
		body.Status = HealthStatusDegraded
		body.Database = HealthDatabaseDown
		return GetHealthz503JSONResponse(body), nil
	}
	return GetHealthz200JSONResponse(body), nil
}
