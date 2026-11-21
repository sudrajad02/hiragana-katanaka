package models

import "time"

// KanaWritingProgress tracks a user's guided writing practice completions for a KanaCharacter.
type KanaWritingProgress struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	UserID          uint      `gorm:"not null;uniqueIndex:idx_user_kana_writing;index" json:"user_id"`
	KanaID          uint      `gorm:"not null;uniqueIndex:idx_user_kana_writing;index" json:"kana_id"`
	CompletedCount  int       `gorm:"not null;default:0" json:"completed_count"`
	PerfectCount    int       `gorm:"not null;default:0" json:"perfect_count"`
	TotalMistakes   int       `gorm:"not null;default:0" json:"total_mistakes"`
	LastPracticedAt time.Time `gorm:"not null" json:"last_practiced_at"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}
