package services

import (
	"errors"
	"time"

	"hiragana-katakana-test/server/internal/models"

	"gorm.io/gorm"
)

var ErrKanaNotFound = errors.New("huruf kana tidak ditemukan")

// WritingProgressDTO summarizes a user's guided writing practice progress for a single kana.
type WritingProgressDTO struct {
	KanaID          uint      `json:"kana_id"`
	CompletedCount  int       `json:"completed_count"`
	PerfectCount    int       `json:"perfect_count"`
	TotalMistakes   int       `json:"total_mistakes"`
	LastPracticedAt time.Time `json:"last_practiced_at"`
}

func toWritingProgressDTO(p models.KanaWritingProgress) WritingProgressDTO {
	return WritingProgressDTO{
		KanaID:          p.KanaID,
		CompletedCount:  p.CompletedCount,
		PerfectCount:    p.PerfectCount,
		TotalMistakes:   p.TotalMistakes,
		LastPracticedAt: p.LastPracticedAt,
	}
}

// GetUserWritingProgressMap returns writing progress records indexed by kana_id for a user.
func GetUserWritingProgressMap(db *gorm.DB, userID uint) (map[uint]WritingProgressDTO, error) {
	var rows []models.KanaWritingProgress
	if err := db.Where("user_id = ?", userID).Find(&rows).Error; err != nil {
		return nil, err
	}

	result := make(map[uint]WritingProgressDTO, len(rows))
	for _, row := range rows {
		result[row.KanaID] = toWritingProgressDTO(row)
	}
	return result, nil
}

// RecordWritingPractice records a completed guided writing practice for (userID, kanaID).
func RecordWritingPractice(db *gorm.DB, userID, kanaID uint, mistakes int) (*WritingProgressDTO, error) {
	if mistakes < 0 || mistakes > 1000 {
		return nil, ErrInvalidInput
	}

	var kana models.KanaCharacter
	if err := db.Select("id").First(&kana, kanaID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrKanaNotFound
		}
		return nil, err
	}

	var saved models.KanaWritingProgress
	err := db.Transaction(func(tx *gorm.DB) error {
		now := time.Now()
		var existing models.KanaWritingProgress
		findErr := tx.Where("user_id = ? AND kana_id = ?", userID, kanaID).First(&existing).Error
		if findErr != nil {
			if !errors.Is(findErr, gorm.ErrRecordNotFound) {
				return findErr
			}
			perfectIncrement := 0
			if mistakes == 0 {
				perfectIncrement = 1
			}
			saved = models.KanaWritingProgress{
				UserID:          userID,
				KanaID:          kanaID,
				CompletedCount:  1,
				PerfectCount:    perfectIncrement,
				TotalMistakes:   mistakes,
				LastPracticedAt: now,
			}
			return tx.Create(&saved).Error
		}

		existing.CompletedCount++
		if mistakes == 0 {
			existing.PerfectCount++
		}
		existing.TotalMistakes += mistakes
		existing.LastPracticedAt = now
		if err := tx.Save(&existing).Error; err != nil {
			return err
		}
		saved = existing
		return nil
	})
	if err != nil {
		return nil, err
	}

	dto := toWritingProgressDTO(saved)
	return &dto, nil
}
