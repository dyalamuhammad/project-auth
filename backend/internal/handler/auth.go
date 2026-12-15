package handler

import (
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"time"

	"project-auth/internal/middleware"

	"golang.org/x/crypto/bcrypt"

	"project-auth/internal/store"
	"unicode"

	"project-auth/internal/ratelimit"
)

const CookieName = middleware.CookieName

var usernameRe = regexp.MustCompile(`^[a-zA-Z0-9_]{3,32}$`)

type Auth struct {
	store   *store.Store
	ttl     time.Duration
	limiter *ratelimit.Limiter
}

func NewAuth(s *store.Store, ttl time.Duration) *Auth {
	return &Auth{store: s, ttl: ttl, limiter: ratelimit.New(5, 15*time.Minute)}
}

func hasLetterAndDigit(s string) bool {
	var letter, digit bool
	for _, c := range s {
		if unicode.IsLetter(c) {
			letter = true
		} else if unicode.IsDigit(c) {
			digit = true
		}
	}
	return letter && digit
}

func (h *Auth) Register(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email    string `json:"email"`
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	in.Email = strings.TrimSpace(in.Email)
	in.Username = strings.TrimSpace(in.Username)

	if _, err := mail.ParseAddress(in.Email); err != nil {
		writeError(w, http.StatusBadRequest, "invalid email")
		return
	}
	if !usernameRe.MatchString(in.Username) {
		writeError(w, http.StatusBadRequest, "username must be 3-32 chars: letters, digits, underscore")
		return
	}
	if len(in.Password) < 8 || len(in.Password) > 72 {
		writeError(w, http.StatusBadRequest, "password must be 8-72 characters")
		return
	}

	if !hasLetterAndDigit(in.Password) {
		writeError(w, http.StatusBadRequest, "password must contain letters and digits")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	user, err := h.store.CreateUser(r.Context(), in.Email, in.Username, string(hash))
	if errors.Is(err, store.ErrDuplicate) {
		writeError(w, http.StatusConflict, "email or username already used")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusCreated, user)
}

func (h *Auth) Login(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Login    string `json:"login"` // email atau username
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}

	key := strings.ToLower(strings.TrimSpace(in.Login))
	if h.limiter.Blocked(key) {
		w.Header().Set("Retry-After", "900")
		writeError(w, http.StatusTooManyRequests, "too many failed attempts, try again later")
		return
	}

	user, err := h.store.FindByLogin(r.Context(), key)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	if err != nil || bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(in.Password)) != nil {
		h.limiter.Fail(key)
		writeError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	h.limiter.Reset(key)

	token, err := store.NewToken()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if err := h.store.CreateSession(r.Context(), user.ID, store.HashToken(token),
		r.UserAgent(), ip, h.ttl); err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Expires:  time.Now().Add(h.ttl),
	})
	writeJSON(w, http.StatusOK, map[string]any{"token": token, "user": user})
}