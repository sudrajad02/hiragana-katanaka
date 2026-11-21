package main

import (
	"log"

	"hiragana-katakana-test/server/internal/config"
	"hiragana-katakana-test/server/internal/database"
	"hiragana-katakana-test/server/internal/router"
)

func main() {
	cfg := config.Load()

	db, err := database.ConnectMySQL(cfg)
	if err != nil {
		log.Fatalf("Gagal koneksi database: %v", err)
	}

	if err := database.Migrate(db); err != nil {
		log.Fatalf("Gagal migrasi schema database: %v", err)
	}

	if err := database.SeedKana(db); err != nil {
		log.Fatalf("Gagal seed data hiragana & katakana: %v", err)
	}

	if err := database.SeedKanji(db); err != nil {
		log.Fatalf("Gagal seed data kanji N5: %v", err)
	}

	engine := router.New(db, cfg)
	log.Printf("KanaTest API berjalan di http://localhost:%s", cfg.Port)
	if err := engine.Run(":" + cfg.Port); err != nil {
		log.Fatalf("Server berhenti: %v", err)
	}
}
