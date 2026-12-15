package handler

import (
	"net/http"
	"time"

	"project-auth/internal/middleware"
	"project-auth/internal/store"

	"github.com/go-chi/chi/v5"
)

func (h *Auth) Logout(w http.ResponseWriter, r *http.Request) {
	token := middleware.TokenFromContext(r.Context())
	if err := h.store.DeleteSession(r.Context(), store.HashToken(token)); err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Expires:  time.Unix(0, 0),
		MaxAge:   -1,
	})
	writeJSON(w, http.StatusOK, map[string]string{"message": "logged out"})
}

func (h *Auth) Me(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, middleware.UserFromContext(r.Context()))
}

func (h *Auth) Sessions(w http.ResponseWriter, r *http.Request) {
	u := middleware.UserFromContext(r.Context())
	cur := store.HashToken(middleware.TokenFromContext(r.Context()))
	list, err := h.store.ListSessions(r.Context(), u.ID, cur)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (h *Auth) RevokeSession(w http.ResponseWriter, r *http.Request) {
	u := middleware.UserFromContext(r.Context())
	ok, err := h.store.DeleteSessionByID(r.Context(), u.ID, chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	if !ok {
		writeError(w, http.StatusNotFound, "session not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "session revoked"})
}