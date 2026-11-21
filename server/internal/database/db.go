package database

import (
	"fmt"

	"hiragana-katakana-test/server/internal/config"
	"hiragana-katakana-test/server/internal/models"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// ConnectMySQL opens a GORM connection to the configured MySQL database using utf8mb4.
func ConnectMySQL(cfg *config.Config) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&collation=utf8mb4_unicode_ci&parseTime=True&loc=Local",
		cfg.DBUser,
		cfg.DBPassword,
		cfg.DBHost,
		cfg.DBPort,
		cfg.DBName,
	)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Warn),
	})
	if err != nil {
		return nil, fmt.Errorf("gagal terhubung ke MySQL: %w", err)
	}

	return db, nil
}

// Migrate runs GORM AutoMigrate for all application models.
func Migrate(db *gorm.DB) error {
	return db.AutoMigrate(
		&models.User{},
		&models.KanaCharacter{},
		&models.QuizAttempt{},
		&models.QuizAnswer{},
		&models.KanaWritingProgress{},
		&models.KanjiCharacter{},
		&models.KanjiVocabExample{},
		&models.KanjiWritingProgress{},
		&models.KanjiQuizAnswer{},
	)
}
