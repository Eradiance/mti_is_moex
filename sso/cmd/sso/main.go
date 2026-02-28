package main

import (
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"github.com/mti-is-moex/sso/internal/app"
	"github.com/mti-is-moex/sso/internal/config"
)

func main() {
	cfg := config.Load()

	log := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	log.Info("starting SSO service", "grpc_port", cfg.GRPC.Port, "rest_port", cfg.REST.Port)

	application, err := app.New(cfg, log)
	if err != nil {
		log.Error("failed to init app", "err", err)
		os.Exit(1)
	}

	// Run gRPC server in goroutine
	go func() {
		if err := application.GRPCSrv.Run(cfg.GRPC.Port); err != nil {
			log.Error("gRPC server error", "err", err)
			os.Exit(1)
		}
	}()

	// Run REST server in goroutine
	go func() {
		if err := application.RESTSrv.Run(cfg.REST.Port); err != nil {
			log.Error("REST server error", "err", err)
			os.Exit(1)
		}
	}()

	// Wait for shutdown signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Info("shutting down SSO service")
}
