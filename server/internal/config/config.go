package config

import (
	"os"
	"strings"

	"github.com/joho/godotenv"
)

// Config holds application configuration loaded from environment variables.
type Config struct {
	Port         string
	DBHost       string
	DBPort       string
	DBUser       string
	DBPassword   string
	DBName       string
	JWTSecret    string
	CORSOrigin   string
	CookieSecure bool
}

// Load reads environment variables (with optional .env file) and applies safe defaults.
func Load() *Config {
	_ = godotenv.Load()

	return &Config{
		Port:         getEnv("PORT", "8080"),
		DBHost:       getEnv("DB_HOST", "127.0.0.1"),
		DBPort:       getEnv("DB_PORT", "3306"),
		DBUser:       getEnv("DB_USER", "root"),
		DBPassword:   getEnv("DB_PASSWORD", ""),
		DBName:       getEnv("DB_NAME", "hiragana_katakana_test"),
		JWTSecret:    getEnv("JWT_SECRET", "ganti-dengan-secret-key-minimal-32-karakter-untuk-dev"),
		CORSOrigin:   getEnv("CORS_ORIGIN", "http://localhost:5173"),
		CookieSecure: strings.EqualFold(getEnv("COOKIE_SECURE", "false"), "true"),
	}
}

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok {
		return val
	}
	return fallback
}
