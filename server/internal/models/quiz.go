package models

import "time"

// QuizAttempt stores the summary of a completed quiz session for a user.
type QuizAttempt struct {
	ID               uint              `gorm:"primaryKey" json:"id"`
	UserID           uint              `gorm:"not null;index" json:"user_id"`
	Subject          string            `gorm:"size:16;not null;default:'kana';index" json:"subject"`
	ScriptFilter     string            `gorm:"size:16;not null" json:"script_filter"`
	QuizMode         string            `gorm:"size:24;not null" json:"quiz_mode"`
	Direction        string            `gorm:"size:32;not null" json:"direction"`
	KanjiCategory    string            `gorm:"size:32;not null;default:''" json:"kanji_category,omitempty"`
	IsWeaknessDrill  bool              `gorm:"not null;default:false" json:"is_weakness_drill"`
	RowGroups        string            `gorm:"size:120;not null;default:''" json:"row_groups"`
	TimerMode        string            `gorm:"size:16;not null;default:'countup'" json:"timer_mode"`
	TimeLimitSeconds int               `gorm:"not null;default:0" json:"time_limit_seconds"`
	PassedN5         bool              `gorm:"not null;default:false" json:"passed_n5"`
	TotalQuestions   int               `gorm:"not null" json:"total_questions"`
	CorrectCount     int               `gorm:"not null" json:"correct_count"`
	WrongCount       int               `gorm:"not null" json:"wrong_count"`
	UnansweredCount  int               `gorm:"not null" json:"unanswered_count"`
	ScorePercent     float64           `gorm:"not null" json:"score_percent"`
	DurationSeconds  int               `gorm:"not null" json:"duration_seconds"`
	CreatedAt        time.Time         `json:"created_at"`
	Answers          []QuizAnswer      `gorm:"foreignKey:AttemptID;constraint:OnDelete:CASCADE;" json:"answers,omitempty"`
	KanjiAnswers     []KanjiQuizAnswer `gorm:"foreignKey:AttemptID;constraint:OnDelete:CASCADE;" json:"kanji_answers,omitempty"`
}

// QuizAnswer stores a single graded question and user response within a QuizAttempt.
type QuizAnswer struct {
	ID             uint          `gorm:"primaryKey" json:"id"`
	AttemptID      uint          `gorm:"not null;index" json:"attempt_id"`
	QuestionNumber int           `gorm:"not null" json:"question_number"`
	KanaID         uint          `gorm:"not null;index" json:"kana_id"`
	Kana           KanaCharacter `gorm:"foreignKey:KanaID" json:"kana"`
	PromptText     string        `gorm:"size:32;not null" json:"prompt_text"`
	PromptScript   string        `gorm:"size:16;not null" json:"prompt_script"`
	ExpectedAnswer string        `gorm:"size:32;not null" json:"expected_answer"`
	UserAnswer     string        `gorm:"size:64;not null;default:''" json:"user_answer"`
	IsCorrect      bool          `gorm:"not null;default:false" json:"is_correct"`
	IsAnswered     bool          `gorm:"not null;default:false" json:"is_answered"`
	OptionsJSON    string        `gorm:"type:text" json:"options_json,omitempty"`
}
