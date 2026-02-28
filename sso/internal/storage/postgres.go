package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	_ "github.com/lib/pq"
)

var (
	ErrUserNotFound = errors.New("user not found")
	ErrUserExists   = errors.New("user already exists")
	ErrCodeNotFound = errors.New("verification code not found")
)

type User struct {
	ID       int64
	Username string
	Email    string
	PassHash []byte
	Verified bool
}

type Storage struct {
	db *sql.DB
}

func New(dsn string) (*Storage, error) {
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, fmt.Errorf("open db: %w", err)
	}
	if err = db.Ping(); err != nil {
		return nil, fmt.Errorf("ping db: %w", err)
	}
	return &Storage{db: db}, nil
}

func (s *Storage) Close() error {
	return s.db.Close()
}

func (s *Storage) SaveUser(ctx context.Context, username, email string, passHash []byte) (int64, error) {
	const q = `INSERT INTO users (username, email, pass_hash) VALUES ($1, $2, $3) RETURNING id`
	var id int64
	err := s.db.QueryRowContext(ctx, q, username, email, passHash).Scan(&id)
	if err != nil {
		if containsSubstring(err.Error(), "23505") {
			return 0, fmt.Errorf("%w: %s", ErrUserExists, email)
		}
		return 0, fmt.Errorf("save user: %w", err)
	}
	return id, nil
}

func (s *Storage) UserByEmail(ctx context.Context, email string) (User, error) {
	const q = `SELECT id, username, email, pass_hash, verified FROM users WHERE email = $1`
	var u User
	err := s.db.QueryRowContext(ctx, q, email).Scan(&u.ID, &u.Username, &u.Email, &u.PassHash, &u.Verified)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return User{}, ErrUserNotFound
		}
		return User{}, fmt.Errorf("user by email: %w", err)
	}
	return u, nil
}

func (s *Storage) UserByID(ctx context.Context, id int64) (User, error) {
	const q = `SELECT id, username, email, pass_hash, verified FROM users WHERE id = $1`
	var u User
	err := s.db.QueryRowContext(ctx, q, id).Scan(&u.ID, &u.Username, &u.Email, &u.PassHash, &u.Verified)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return User{}, ErrUserNotFound
		}
		return User{}, fmt.Errorf("user by id: %w", err)
	}
	return u, nil
}

func (s *Storage) SaveVerificationCode(ctx context.Context, userID int64, code string, expiresAt time.Time) error {
	const q = `INSERT INTO verification_codes (user_id, code, expires_at) VALUES ($1, $2, $3)`
	_, err := s.db.ExecContext(ctx, q, userID, code, expiresAt)
	return err
}

func (s *Storage) GetLatestCode(ctx context.Context, userID int64) (string, time.Time, error) {
	const q = `
		SELECT code, expires_at FROM verification_codes
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT 1`
	var code string
	var expiresAt time.Time
	err := s.db.QueryRowContext(ctx, q, userID).Scan(&code, &expiresAt)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return "", time.Time{}, ErrCodeNotFound
		}
		return "", time.Time{}, fmt.Errorf("get latest code: %w", err)
	}
	return code, expiresAt, nil
}

func (s *Storage) MarkUserVerified(ctx context.Context, userID int64) error {
	const q = `UPDATE users SET verified = TRUE WHERE id = $1`
	_, err := s.db.ExecContext(ctx, q, userID)
	return err
}

func containsSubstring(s, sub string) bool {
	for i := 0; i <= len(s)-len(sub); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
