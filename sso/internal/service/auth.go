package service

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"log/slog"
	"math/big"
	"net/smtp"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/mti-is-moex/sso/internal/config"
	"github.com/mti-is-moex/sso/internal/storage"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrInvalidToken       = errors.New("invalid token")
	ErrEmailNotVerified   = errors.New("email not verified")
	ErrInvalidCode        = errors.New("invalid or expired code")
)

type Auth struct {
	store     *storage.Storage
	jwtSecret []byte
	jwtTTL    time.Duration
	smtp      config.SMTPConfig
	log       *slog.Logger
}

type Claims struct {
	jwt.RegisteredClaims
	UserID int64  `json:"uid"`
	Email  string `json:"email"`
}

func NewAuth(store *storage.Storage, jwtSecret string, jwtTTL time.Duration, smtpCfg config.SMTPConfig, log *slog.Logger) *Auth {
	return &Auth{
		store:     store,
		jwtSecret: []byte(jwtSecret),
		jwtTTL:    jwtTTL,
		smtp:      smtpCfg,
		log:       log,
	}
}

// Register creates user, sends 6-digit code to email. Returns userID (no token yet).
func (a *Auth) Register(ctx context.Context, username, email, password string) (int64, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return 0, fmt.Errorf("hash password: %w", err)
	}

	userID, err := a.store.SaveUser(ctx, username, email, hash)
	if err != nil {
		return 0, err
	}

	code, err := generateCode()
	if err != nil {
		return 0, fmt.Errorf("generate code: %w", err)
	}

	if err = a.store.SaveVerificationCode(ctx, userID, code, time.Now().Add(15*time.Minute)); err != nil {
		return 0, fmt.Errorf("save code: %w", err)
	}

	go a.sendVerificationEmail(email, code)

	return userID, nil
}

// VerifyEmail checks the code, marks user as verified, returns JWT token.
func (a *Auth) VerifyEmail(ctx context.Context, userID int64, code string) (int64, string, error) {
	storedCode, expiresAt, err := a.store.GetLatestCode(ctx, userID)
	if err != nil || time.Now().After(expiresAt) || storedCode != code {
		return 0, "", ErrInvalidCode
	}

	user, err := a.store.UserByID(ctx, userID)
	if err != nil {
		return 0, "", fmt.Errorf("get user: %w", err)
	}

	if err = a.store.MarkUserVerified(ctx, userID); err != nil {
		return 0, "", fmt.Errorf("mark verified: %w", err)
	}

	token, err := a.newToken(userID, user.Email)
	if err != nil {
		return 0, "", fmt.Errorf("new token: %w", err)
	}

	return userID, token, nil
}

// ResendCode generates a new code and sends it again.
func (a *Auth) ResendCode(ctx context.Context, userID int64) error {
	user, err := a.store.UserByID(ctx, userID)
	if err != nil {
		return fmt.Errorf("get user: %w", err)
	}

	code, err := generateCode()
	if err != nil {
		return fmt.Errorf("generate code: %w", err)
	}

	if err = a.store.SaveVerificationCode(ctx, userID, code, time.Now().Add(15*time.Minute)); err != nil {
		return fmt.Errorf("save code: %w", err)
	}

	go a.sendVerificationEmail(user.Email, code)
	return nil
}

func (a *Auth) Login(ctx context.Context, email, password string) (int64, string, error) {
	user, err := a.store.UserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, storage.ErrUserNotFound) {
			return 0, "", ErrInvalidCredentials
		}
		return 0, "", fmt.Errorf("get user: %w", err)
	}

	if err = bcrypt.CompareHashAndPassword(user.PassHash, []byte(password)); err != nil {
		return 0, "", ErrInvalidCredentials
	}

	if !user.Verified {
		return user.ID, "", ErrEmailNotVerified
	}

	token, err := a.newToken(user.ID, user.Email)
	if err != nil {
		return 0, "", fmt.Errorf("new token: %w", err)
	}

	return user.ID, token, nil
}

func (a *Auth) ValidateToken(_ context.Context, tokenStr string) (int64, string, error) {
	token, err := jwt.ParseWithClaims(tokenStr, &Claims{}, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		return a.jwtSecret, nil
	})
	if err != nil {
		return 0, "", ErrInvalidToken
	}

	claims, ok := token.Claims.(*Claims)
	if !ok || !token.Valid {
		return 0, "", ErrInvalidToken
	}

	return claims.UserID, claims.Email, nil
}

func (a *Auth) newToken(userID int64, email string) (string, error) {
	now := time.Now()
	claims := Claims{
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(a.jwtTTL)),
		},
		UserID: userID,
		Email:  email,
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(a.jwtSecret)
}

func (a *Auth) sendVerificationEmail(to, code string) {
	body := fmt.Sprintf("Ваш код подтверждения: %s\n\nКод действителен 15 минут.", code)

	if a.smtp.Host == "" {
		a.log.Info("SMTP не настроен — код (dev mode)", "email", to, "code", code)
		return
	}

	msg := []byte(
		"To: " + to + "\r\n" +
			"Subject: Подтверждение регистрации — MOEX Dashboard\r\n" +
			"Content-Type: text/plain; charset=UTF-8\r\n" +
			"\r\n" + body + "\r\n",
	)

	smtpAuth := smtp.PlainAuth("", a.smtp.Username, a.smtp.Password, a.smtp.Host)
	if err := smtp.SendMail(a.smtp.Host+":"+a.smtp.Port, smtpAuth, a.smtp.From, []string{to}, msg); err != nil {
		a.log.Error("send email failed", "to", to, "err", err)
	}
}

func generateCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}
