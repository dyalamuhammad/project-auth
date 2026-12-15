package handler

import (
	"net/http"

	"github.com/go-chi/chi/v5"

	"project-auth/internal/store"
)

type Admin struct{ store *store.Store }

func NewAdmin(s *store.Store) *Admin { return &Admin{store: s} }

func (h *Admin) ListUsers(w http.ResponseWriter, r *http.Request) {
	users, err := h.store.ListUsers(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, users)
}

// ForceLogout menghapus seluruh sesi user target, efeknya langsung
// karena setiap request dicek ke tabel sessions.
func (h *Admin) ForceLogout(w http.ResponseWriter, r *http.Request) {
	n, err := h.store.DeleteUserSessions(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"message": "user logged out", "sessions_removed": n})
}