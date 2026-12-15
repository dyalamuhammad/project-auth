package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"project-auth/internal/config"
	"project-auth/internal/db"
	"project-auth/internal/handler"
	"project-auth/internal/middleware"
	"project-auth/internal/store"

	"golang.org/x/crypto/bcrypt"
)

func main() {
	cfg := config.Load()
	ctx := context.Background()

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	if err := db.Migrate(cfg.DatabaseURL); err != nil {
		log.Fatalf("migration failed: %v", err)
	}

	st := store.New(pool)
	adminHash, err := bcrypt.GenerateFromPassword([]byte(cfg.AdminPassword), bcrypt.DefaultCost)
	if err != nil {
		log.Fatal(err)
	}
	if err := st.EnsureAdmin(ctx, cfg.AdminEmail, cfg.AdminUsername, string(adminHash)); err != nil {
		log.Fatalf("seed admin failed: %v", err)
	}
	adminH := handler.NewAdmin(st)
	authH := handler.NewAuth(st, cfg.SessionTTL)

	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			req.Body = http.MaxBytesReader(w, req.Body, 1<<20) // 1 MB
			next.ServeHTTP(w, req)
		})
	})
	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		c, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		status := "ok"
		if err := pool.Ping(c); err != nil {
			status = "db_down"
			w.WriteHeader(http.StatusServiceUnavailable)
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"status": status})
	})
	r.Post("/auth/register", authH.Register)
	r.Post("/auth/login", authH.Login)

	r.Group(func(r chi.Router) {
		r.Use(middleware.Auth(st))
		r.Post("/auth/logout", authH.Logout)
		r.Get("/me", authH.Me)
		r.Get("/me/sessions", authH.Sessions)
		r.Delete("/me/sessions/{id}", authH.RevokeSession)
		r.Group(func(r chi.Router) {
			r.Use(middleware.RequireAdmin)
			r.Get("/admin/users", adminH.ListUsers)
			r.Post("/admin/users/{id}/logout", adminH.ForceLogout)
		})
	})

	log.Printf("server listening on :%s", cfg.Port)
	log.Fatal(http.ListenAndServe(":"+cfg.Port, r))
}