package config

import (
	"fmt"
	"os"
	"strconv"
	"time"
)

type Config struct {
	DB   DBConfig
	JWT  JWTConfig
	GRPC GRPCConfig
	REST RESTConfig
	SMTP SMTPConfig
}

type DBConfig struct {
	Host     string
	Port     int
	User     string
	Password string
	Name     string
}

func (d DBConfig) DSN() string {
	return fmt.Sprintf(
		"host=%s port=%d user=%s password=%s dbname=%s sslmode=disable",
		d.Host, d.Port, d.User, d.Password, d.Name,
	)
}

type JWTConfig struct {
	Secret string
	TTL    time.Duration
}

type GRPCConfig struct {
	Port int
}

type RESTConfig struct {
	Port int
}

// SMTPConfig holds SMTP credentials.
// If Host is empty, the service logs the verification code to stdout (dev mode).
type SMTPConfig struct {
	Host     string
	Port     string
	Username string
	Password string
	From     string
}

func Load() *Config {
	return &Config{
		DB: DBConfig{
			Host:     getEnv("DB_HOST", "localhost"),
			Port:     getEnvInt("DB_PORT", 5432),
			User:     getEnv("DB_USER", "sso"),
			Password: getEnv("DB_PASSWORD", "sso_secret"),
			Name:     getEnv("DB_NAME", "sso_db"),
		},
		JWT: JWTConfig{
			Secret: getEnv("JWT_SECRET", "dev_secret_change_in_prod"),
			TTL:    time.Duration(getEnvInt("JWT_TTL_HOURS", 24)) * time.Hour,
		},
		GRPC: GRPCConfig{
			Port: getEnvInt("GRPC_PORT", 50051),
		},
		REST: RESTConfig{
			Port: getEnvInt("REST_PORT", 8080),
		},
		SMTP: SMTPConfig{
			Host:     getEnv("SMTP_HOST", ""),
			Port:     getEnv("SMTP_PORT", "587"),
			Username: getEnv("SMTP_USERNAME", ""),
			Password: getEnv("SMTP_PASSWORD", ""),
			From:     getEnv("SMTP_FROM", ""),
		},
	}
}

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if v, ok := os.LookupEnv(key); ok {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return fallback
}
