package store

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// MaxSessions adalah batas sesi aktif per akun.
const MaxSessions = 2

var (
	ErrDuplicate = errors.New("email or username already used")
	ErrNotFound  = errors.New("not found")
)

type Store struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Store { return &Store{pool: pool} }

type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	Username     string    `json:"username"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

// NewToken membuat token acak. Hanya hash-nya yang disimpan di DB.
func NewToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (s *Store) CreateUser(ctx context.Context, email, username, passwordHash string) (*User, error) {
	u := &User{Email: email, Username: username, Role: "user"}
	err := s.pool.QueryRow(ctx,
		`INSERT INTO users (email, username, password_hash)
		 VALUES ($1, $2, $3) RETURNING id::text, created_at`,
		email, username, passwordHash).Scan(&u.ID, &u.CreatedAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrDuplicate
		}
		return nil, err
	}
	return u, nil
}

// FindByLogin mencari user berdasarkan email ATAU username (case-insensitive).
func (s *Store) FindByLogin(ctx context.Context, login string) (*User, error) {
	u := &User{}
	err := s.pool.QueryRow(ctx,
		`SELECT id::text, email, username, password_hash, role, created_at
		 FROM users
		 WHERE lower(email) = lower($1) OR lower(username) = lower($1)`,
		login).Scan(&u.ID, &u.Email, &u.Username, &u.PasswordHash, &u.Role, &u.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	return u, err
}

// CreateSession membuat sesi baru dan MENEGAKKAN BATAS 2 SESI.
// Dalam satu transaksi: kunci baris user, insert sesi, lalu hapus
// semua sesi kecuali MaxSessions yang terbaru.
func (s *Store) CreateSession(ctx context.Context, userID, tokenHash, userAgent, ip string, ttl time.Duration) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	// Lock supaya login paralel untuk akun yang sama diproses berurutan.
	if _, err := tx.Exec(ctx, `SELECT 1 FROM users WHERE id = $1 FOR UPDATE`, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO sessions (user_id, token_hash, user_agent, ip, expires_at)
		 VALUES ($1, $2, $3, $4, now() + $5::interval)`,
		userID, tokenHash, userAgent, ip, ttl.String()); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx,
		`DELETE FROM sessions
		 WHERE user_id = $1
		   AND id NOT IN (
		     SELECT id FROM sessions WHERE user_id = $1
		     ORDER BY created_at DESC LIMIT $2
		   )`, userID, MaxSessions); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// FindUserByToken mengembalikan user pemilik sesi yang valid (belum kedaluwarsa).
// Dicek ke DB di setiap request, jadi sesi yang dihapus (logout / force logout)
// langsung tidak berlaku.
func (s *Store) FindUserByToken(ctx context.Context, tokenHash string) (*User, error) {
	u := &User{}
	err := s.pool.QueryRow(ctx,
		`SELECT u.id::text, u.email, u.username, u.password_hash, u.role, u.created_at
		 FROM sessions s JOIN users u ON u.id = s.user_id
		 WHERE s.token_hash = $1 AND s.expires_at > now()`,
		tokenHash).Scan(&u.ID, &u.Email, &u.Username, &u.PasswordHash, &u.Role, &u.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	_, _ = s.pool.Exec(ctx, `UPDATE sessions SET last_seen_at = now() WHERE token_hash = $1`, tokenHash)
	return u, nil
}

// DeleteSession menghapus satu sesi berdasarkan hash token (logout).
func (s *Store) DeleteSession(ctx context.Context, tokenHash string) error {
	_, err := s.pool.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, tokenHash)
	return err
}

// EnsureAdmin membuat akun admin jika belum ada (idempotent).
// Kalau email/username sudah terpakai, tidak melakukan apa-apa.
func (s *Store) EnsureAdmin(ctx context.Context, email, username, passwordHash string) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO users (email, username, password_hash, role)
		 VALUES ($1, $2, $3, 'admin')
		 ON CONFLICT DO NOTHING`,
		email, username, passwordHash)
	return err
}

type AdminUser struct {
	User
	ActiveSessions int `json:"active_sessions"`
}

// ListUsers mengembalikan semua user beserta jumlah sesi aktifnya.
func (s *Store) ListUsers(ctx context.Context) ([]AdminUser, error) {
	rows, err := s.pool.Query(ctx,
		`SELECT u.id::text, u.email, u.username, u.role, u.created_at,
		        COUNT(s.id) FILTER (WHERE s.expires_at > now())
		 FROM users u LEFT JOIN sessions s ON s.user_id = u.id
		 GROUP BY u.id
		 ORDER BY u.created_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	users := []AdminUser{}
	for rows.Next() {
		var u AdminUser
		if err := rows.Scan(&u.ID, &u.Email, &u.Username, &u.Role, &u.CreatedAt, &u.ActiveSessions); err != nil {
			return nil, err
		}
		users = append(users, u)
	}
	return users, rows.Err()
}

// DeleteUserSessions menghapus SEMUA sesi milik satu user (force logout).
// Mengembalikan jumlah sesi yang dihapus.
func (s *Store) DeleteUserSessions(ctx context.Context, userID string) (int64, error) {
	tag, err := s.pool.Exec(ctx, `DELETE FROM sessions WHERE user_id::text = $1`, userID)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}