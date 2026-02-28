package grpcserver

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"

	ssov1 "github.com/mti-is-moex/sso/gen/sso"
	"github.com/mti-is-moex/sso/internal/service"
	"github.com/mti-is-moex/sso/internal/storage"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type authService interface {
	Register(ctx context.Context, username, email, password string) (int64, error)
	Login(ctx context.Context, email, password string) (int64, string, error)
	ValidateToken(ctx context.Context, token string) (int64, string, error)
}

type Server struct {
	ssov1.UnimplementedSSOServer
	auth authService
	log  *slog.Logger
}

func New(auth authService, log *slog.Logger) *Server {
	return &Server{auth: auth, log: log}
}

func (s *Server) Run(port int) error {
	lis, err := net.Listen("tcp", fmt.Sprintf(":%d", port))
	if err != nil {
		return fmt.Errorf("listen grpc: %w", err)
	}
	srv := grpc.NewServer()
	ssov1.RegisterSSOServer(srv, s)
	s.log.Info("gRPC server started", "port", port)
	return srv.Serve(lis)
}

func (s *Server) Register(ctx context.Context, req *ssov1.RegisterRequest) (*ssov1.RegisterResponse, error) {
	if req.GetUsername() == "" || req.GetEmail() == "" || req.GetPassword() == "" {
		return nil, status.Error(codes.InvalidArgument, "username, email and password are required")
	}

	userID, err := s.auth.Register(ctx, req.GetUsername(), req.GetEmail(), req.GetPassword())
	if err != nil {
		if errors.Is(err, storage.ErrUserExists) {
			return nil, status.Error(codes.AlreadyExists, "user already exists")
		}
		s.log.Error("register", "err", err)
		return nil, status.Error(codes.Internal, "internal error")
	}

	return &ssov1.RegisterResponse{UserId: userID}, nil
}

func (s *Server) Login(ctx context.Context, req *ssov1.LoginRequest) (*ssov1.LoginResponse, error) {
	if req.GetEmail() == "" || req.GetPassword() == "" {
		return nil, status.Error(codes.InvalidArgument, "email and password are required")
	}

	userID, token, err := s.auth.Login(ctx, req.GetEmail(), req.GetPassword())
	if err != nil {
		if errors.Is(err, service.ErrInvalidCredentials) {
			return nil, status.Error(codes.Unauthenticated, "invalid credentials")
		}
		s.log.Error("login", "err", err)
		return nil, status.Error(codes.Internal, "internal error")
	}

	return &ssov1.LoginResponse{UserId: userID, Token: token}, nil
}

func (s *Server) ValidateToken(ctx context.Context, req *ssov1.ValidateTokenRequest) (*ssov1.ValidateTokenResponse, error) {
	if req.GetToken() == "" {
		return &ssov1.ValidateTokenResponse{Valid: false}, nil
	}

	userID, email, err := s.auth.ValidateToken(ctx, req.GetToken())
	if err != nil {
		return &ssov1.ValidateTokenResponse{Valid: false}, nil
	}

	return &ssov1.ValidateTokenResponse{Valid: true, UserId: userID, Email: email}, nil
}
