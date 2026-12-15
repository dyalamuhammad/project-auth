package config

import (
	"os"
	"strconv"
	"time"
)

type Config struct {
	Port        string
	DatabaseURL string
	SessionTTL  time.Duration
	AdminEmail    string
	AdminUsername string
	AdminPassword string
}

func Load() Config {
	hours, err := strconv.Atoi(getenv("SESSION_TTL_HOURS", "24"))
	if err != nil || hours <= 0 {
		hours = 24
	}
	return Config{
		Port:        getenv("PORT", "8080"),
		DatabaseURL: getenv("DATABASE_URL", ""),
		SessionTTL:  time.Duration(hours) * time.Hour,
		AdminEmail:    getenv("ADMIN_EMAIL", "admin@example.com"),
		AdminUsername: getenv("ADMIN_USERNAME", "admin"),
		AdminPassword: getenv("ADMIN_PASSWORD", "Admin12345!"),
	}
}

func getenv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}