package app

import (
	"fmt"
	"log/slog"

	"github.com/mti-is-moex/sso/internal/config"
	grpcserver "github.com/mti-is-moex/sso/internal/grpc"
	"github.com/mti-is-moex/sso/internal/rest"
	"github.com/mti-is-moex/sso/internal/service"
	"github.com/mti-is-moex/sso/internal/storage"
)

type App struct {
	cfg     *config.Config
	log     *slog.Logger
	GRPCSrv *grpcserver.Server
	RESTSrv *rest.Server
}

func New(cfg *config.Config, log *slog.Logger) (*App, error) {
	store, err := storage.New(cfg.DB.DSN())
	if err != nil {
		return nil, fmt.Errorf("init storage: %w", err)
	}

	authSvc := service.NewAuth(store, cfg.JWT.Secret, cfg.JWT.TTL, cfg.SMTP, log)

	return &App{
		cfg:     cfg,
		log:     log,
		GRPCSrv: grpcserver.New(authSvc, log),
		RESTSrv: rest.New(authSvc, log),
	}, nil
}
