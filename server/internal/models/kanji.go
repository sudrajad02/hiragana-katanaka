package models

import "time"

// KanjiCharacter represents a JLPT N5 Kanji character organized by category.
type KanjiCharacter struct {
	ID            uint                `gorm:"primaryKey" json:"id"`
	Character     string              `gorm:"size:8;not null;uniqueIndex" json:"character"`
	Category      string              `gorm:"size:32;not null;index" json:"category"`
	JLPTLevel     string              `gorm:"size:8;not null;index" json:"jlpt_level"`
	MeaningID     string              `gorm:"size:64;not null" json:"meaning_id"`
	OnyomiKana    string              `gorm:"size:64;not null;default:''" json:"onyomi_kana"`
	OnyomiRomaji  string              `gorm:"size:64;not null;default:''" json:"onyomi_romaji"`
	KunyomiKana   string              `gorm:"size:64;not null;default:''" json:"kunyomi_kana"`
	KunyomiRomaji string              `gorm:"size:64;not null;default:''" json:"kunyomi_romaji"`
	QuizOnyomi    string              `gorm:"size:32;not null;default:''" json:"quiz_onyomi"`
	QuizKunyomi   string              `gorm:"size:32;not null;default:''" json:"quiz_kunyomi"`
	StrokeCount   int                 `gorm:"not null" json:"stroke_count"`
	MnemonicID    string              `gorm:"size:255;not null;default:''" json:"mnemonic_id"`
	SortOrder     int                 `gorm:"not null" json:"sort_order"`
	Examples      []KanjiVocabExample `gorm:"foreignKey:KanjiID;constraint:OnDelete:CASCADE;" json:"examples,omitempty"`
}

// KanjiVocabExample stores a JLPT N5 vocabulary word illustrating a KanjiCharacter in context.
type KanjiVocabExample struct {
	ID            uint   `gorm:"primaryKey" json:"id"`
	KanjiID       uint   `gorm:"not null;index" json:"kanji_id"`
	Word          string `gorm:"size:32;not null" json:"word"`
	ReadingKana   string `gorm:"size:64;not null" json:"reading_kana"`
	ReadingRomaji string `gorm:"size:64;not null" json:"reading_romaji"`
	MeaningID     string `gorm:"size:128;not null" json:"meaning_id"`
	Distractors   string `gorm:"size:255;not null;default:''" json:"-"`
	SortOrder     int    `gorm:"not null" json:"sort_order"`
}

// KanjiWritingProgress tracks a user's guided writing practice completions for a KanjiCharacter.
type KanjiWritingProgress struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	UserID          uint      `gorm:"not null;uniqueIndex:idx_user_kanji_writing;index" json:"user_id"`
	KanjiID         uint      `gorm:"not null;uniqueIndex:idx_user_kanji_writing;index" json:"kanji_id"`
	CompletedCount  int       `gorm:"not null;default:0" json:"completed_count"`
	PerfectCount    int       `gorm:"not null;default:0" json:"perfect_count"`
	TotalMistakes   int       `gorm:"not null;default:0" json:"total_mistakes"`
	LastPracticedAt time.Time `gorm:"not null" json:"last_practiced_at"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// KanjiQuizAnswer stores a single graded Kanji question and user response within a QuizAttempt.
type KanjiQuizAnswer struct {
	ID             uint           `gorm:"primaryKey" json:"id"`
	AttemptID      uint           `gorm:"not null;index" json:"attempt_id"`
	QuestionNumber int            `gorm:"not null" json:"question_number"`
	KanjiID        uint           `gorm:"not null;index" json:"kanji_id"`
	Kanji          KanjiCharacter `gorm:"foreignKey:KanjiID" json:"kanji"`
	VocabExampleID *uint          `gorm:"index" json:"vocab_example_id,omitempty"`
	QuestionType   string         `gorm:"size:32;not null" json:"question_type"`
	ReadingType    string         `gorm:"size:16;not null;default:''" json:"reading_type,omitempty"`
	PromptText     string         `gorm:"size:128;not null" json:"prompt_text"`
	PromptHint     string         `gorm:"size:128;not null;default:''" json:"prompt_hint,omitempty"`
	ExpectedAnswer string         `gorm:"size:128;not null" json:"expected_answer"`
	ExpectedRomaji string         `gorm:"size:128;not null;default:''" json:"expected_romaji,omitempty"`
	UserAnswer     string         `gorm:"size:128;not null;default:''" json:"user_answer"`
	IsCorrect      bool           `gorm:"not null;default:false" json:"is_correct"`
	IsAnswered     bool           `gorm:"not null;default:false" json:"is_answered"`
	OptionsJSON    string         `gorm:"type:text" json:"options_json,omitempty"`
}
