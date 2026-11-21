package services

import (
	"encoding/json"
	"errors"
	"math"
	"math/rand/v2"
	"strings"
	"time"

	"hiragana-katakana-test/server/internal/models"

	"gorm.io/gorm"
)

var (
	ErrKanjiNotFound   = errors.New("karakter kanji tidak ditemukan")
	ErrNoWeakKanji     = errors.New("belum ada kanji yang salah di riwayat ujianmu")
	ErrNoMatchingKanji = errors.New("tidak ada kanji yang sesuai dengan filter yang dipilih")
)

const (
	N5PassingScore     = 80.0
	maxTimerLimitSecs  = 7200
)

var validKanjiQuestionTypes = map[string]bool{
	"kanji_to_meaning": true,
	"meaning_to_kanji": true,
	"kanji_to_reading": true,
	"vocab_reading":    true,
	"mixed":            true,
}

var kanjiCategoryLabels = map[string]string{
	"nature": "Alam",
}

// KanjiStat summarizes quiz accuracy for a single KanjiCharacter.
type KanjiStat struct {
	KanjiID         uint    `json:"kanji_id"`
	TotalAttempts   int     `json:"total_attempts"`
	CorrectCount    int     `json:"correct_count"`
	WrongCount      int     `json:"wrong_count"`
	AccuracyPercent float64 `json:"accuracy_percent"`
}

// KanjiWritingProgressDTO summarizes guided writing practice progress for a single Kanji.
type KanjiWritingProgressDTO struct {
	KanjiID         uint      `json:"kanji_id"`
	CompletedCount  int       `json:"completed_count"`
	PerfectCount    int       `json:"perfect_count"`
	TotalMistakes   int       `json:"total_mistakes"`
	LastPracticedAt time.Time `json:"last_practiced_at"`
}

// WeakKanjiItem represents a Kanji character the user frequently misses.
type WeakKanjiItem struct {
	Kanji           models.KanjiCharacter `json:"kanji"`
	TotalAttempts   int                   `json:"total_attempts"`
	CorrectCount    int                   `json:"correct_count"`
	WrongCount      int                   `json:"wrong_count"`
	AccuracyPercent float64               `json:"accuracy_percent"`
}

// KanjiCategorySummary describes an available Kanji category and its character count.
type KanjiCategorySummary struct {
	ID        string `json:"id"`
	LabelID   string `json:"label_id"`
	JLPTLevel string `json:"jlpt_level"`
	Count     int    `json:"count"`
}

// GenerateKanjiQuizRequest configures a JLPT N5 Kanji multiple-choice quiz.
type GenerateKanjiQuizRequest struct {
	Category         string `json:"category"`
	QuestionType     string `json:"question_type"`
	QuestionCount    int    `json:"question_count"`
	WeaknessDrill    bool   `json:"weakness_drill"`
	KanjiIDs         []uint `json:"kanji_ids"`
	TimerMode        string `json:"timer_mode"`
	TimeLimitSeconds int    `json:"time_limit_seconds"`
}

// KanjiQuestionDTO represents one generated Kanji exam question without answer keys or Romaji.
type KanjiQuestionDTO struct {
	QuestionNumber int      `json:"question_number"`
	KanjiID        uint     `json:"kanji_id"`
	VocabExampleID *uint    `json:"vocab_example_id,omitempty"`
	QuestionType   string   `json:"question_type"`
	ReadingType    string   `json:"reading_type,omitempty"`
	PromptText     string   `json:"prompt_text"`
	PromptHint     string   `json:"prompt_hint,omitempty"`
	Category       string   `json:"category"`
	Options        []string `json:"options"`
}

// GeneratedKanjiQuizResponse is returned by POST /api/kanji/quizzes/generate.
type GeneratedKanjiQuizResponse struct {
	Category         string             `json:"category"`
	QuestionType     string             `json:"question_type"`
	IsWeaknessDrill  bool               `json:"is_weakness_drill"`
	TimerMode        string             `json:"timer_mode"`
	TimeLimitSeconds int                `json:"time_limit_seconds"`
	TotalQuestions   int                `json:"total_questions"`
	Questions        []KanjiQuestionDTO `json:"questions"`
}

// SubmitKanjiAnswerInput holds a user's submitted choice for a single Kanji question.
type SubmitKanjiAnswerInput struct {
	QuestionNumber int      `json:"question_number"`
	KanjiID        uint     `json:"kanji_id"`
	VocabExampleID *uint    `json:"vocab_example_id,omitempty"`
	QuestionType   string   `json:"question_type"`
	ReadingType    string   `json:"reading_type,omitempty"`
	Options        []string `json:"options,omitempty"`
	UserAnswer     string   `json:"user_answer"`
}

// SubmitKanjiQuizRequest is the payload for POST /api/kanji/quizzes/submit.
type SubmitKanjiQuizRequest struct {
	Category         string                   `json:"category"`
	QuestionType     string                   `json:"question_type"`
	IsWeaknessDrill  bool                     `json:"is_weakness_drill"`
	TimerMode        string                   `json:"timer_mode"`
	TimeLimitSeconds int                      `json:"time_limit_seconds"`
	DurationSeconds  int                      `json:"duration_seconds"`
	Answers          []SubmitKanjiAnswerInput `json:"answers"`
}

// NormalizeTimerConfig validates timer mode ("countup" or "countdown") and limit seconds.
func NormalizeTimerConfig(timerMode string, timeLimitSeconds int) (string, int, error) {
	mode := strings.ToLower(strings.TrimSpace(timerMode))
	if mode == "" {
		mode = "countup"
	}
	switch mode {
	case "countup":
		return "countup", 0, nil
	case "countdown":
		if timeLimitSeconds <= 0 || timeLimitSeconds > maxTimerLimitSecs {
			return "", 0, ErrInvalidInput
		}
		return "countdown", timeLimitSeconds, nil
	default:
		return "", 0, ErrInvalidInput
	}
}

func FormatKanjiCategoryLabel(category string) string {
	if label, ok := kanjiCategoryLabels[category]; ok {
		return label
	}
	if category == "" {
		return "Umum"
	}
	return strings.ToUpper(category[:1]) + category[1:]
}

func normalizeKanjiQuizConfig(category, questionType string) (string, string, error) {
	cat := strings.ToLower(strings.TrimSpace(category))
	if cat == "" {
		cat = "nature"
	}

	qt := strings.ToLower(strings.TrimSpace(questionType))
	if qt == "" {
		qt = "mixed"
	}
	if !validKanjiQuestionTypes[qt] {
		return "", "", ErrInvalidInput
	}
	return cat, qt, nil
}

func toKanjiWritingProgressDTO(p models.KanjiWritingProgress) KanjiWritingProgressDTO {
	return KanjiWritingProgressDTO{
		KanjiID:         p.KanjiID,
		CompletedCount:  p.CompletedCount,
		PerfectCount:    p.PerfectCount,
		TotalMistakes:   p.TotalMistakes,
		LastPracticedAt: p.LastPracticedAt,
	}
}

// GetUserKanjiWritingProgressMap returns writing progress records indexed by kanji_id.
func GetUserKanjiWritingProgressMap(db *gorm.DB, userID uint) (map[uint]KanjiWritingProgressDTO, error) {
	var rows []models.KanjiWritingProgress
	if err := db.Where("user_id = ?", userID).Find(&rows).Error; err != nil {
		return nil, err
	}
	result := make(map[uint]KanjiWritingProgressDTO, len(rows))
	for _, row := range rows {
		result[row.KanjiID] = toKanjiWritingProgressDTO(row)
	}
	return result, nil
}

// RecordKanjiWritingPractice records a completed guided writing session for a KanjiCharacter.
func RecordKanjiWritingPractice(db *gorm.DB, userID, kanjiID uint, mistakes int) (*KanjiWritingProgressDTO, error) {
	if mistakes < 0 || mistakes > 1000 {
		return nil, ErrInvalidInput
	}

	var kanji models.KanjiCharacter
	if err := db.Select("id").First(&kanji, kanjiID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrKanjiNotFound
		}
		return nil, err
	}

	var saved models.KanjiWritingProgress
	err := db.Transaction(func(tx *gorm.DB) error {
		now := time.Now()
		var existing models.KanjiWritingProgress
		findErr := tx.Where("user_id = ? AND kanji_id = ?", userID, kanjiID).First(&existing).Error
		if findErr != nil {
			if !errors.Is(findErr, gorm.ErrRecordNotFound) {
				return findErr
			}
			perfectIncrement := 0
			if mistakes == 0 {
				perfectIncrement = 1
			}
			saved = models.KanjiWritingProgress{
				UserID:          userID,
				KanjiID:         kanjiID,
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

	dto := toKanjiWritingProgressDTO(saved)
	return &dto, nil
}

// GetUserKanjiStats aggregates per-kanji quiz accuracy for a user.
func GetUserKanjiStats(db *gorm.DB, userID uint) (map[uint]KanjiStat, error) {
	type rawStat struct {
		KanjiID       uint
		TotalAttempts int
		CorrectCount  int
		WrongCount    int
	}

	var rows []rawStat
	err := db.Table("kanji_quiz_answers kqa").
		Select(`
			kqa.kanji_id AS kanji_id,
			COUNT(*) AS total_attempts,
			SUM(CASE WHEN kqa.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
			SUM(CASE WHEN kqa.is_correct = 0 THEN 1 ELSE 0 END) AS wrong_count
		`).
		Joins("JOIN quiz_attempts qatt ON qatt.id = kqa.attempt_id").
		Where("qatt.user_id = ?", userID).
		Group("kqa.kanji_id").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	stats := make(map[uint]KanjiStat, len(rows))
	for _, r := range rows {
		acc := 0.0
		if r.TotalAttempts > 0 {
			acc = math.Round((float64(r.CorrectCount)/float64(r.TotalAttempts))*1000) / 10
		}
		stats[r.KanjiID] = KanjiStat{
			KanjiID:         r.KanjiID,
			TotalAttempts:   r.TotalAttempts,
			CorrectCount:    r.CorrectCount,
			WrongCount:      r.WrongCount,
			AccuracyPercent: acc,
		}
	}
	return stats, nil
}

// BuildKanjiCategorySummaries aggregates category counts from loaded Kanji characters.
func BuildKanjiCategorySummaries(items []models.KanjiCharacter) []KanjiCategorySummary {
	order := make([]string, 0)
	counts := make(map[string]int)
	levels := make(map[string]string)

	for _, item := range items {
		if _, exists := counts[item.Category]; !exists {
			order = append(order, item.Category)
			levels[item.Category] = item.JLPTLevel
		}
		counts[item.Category]++
	}

	summaries := make([]KanjiCategorySummary, 0, len(order))
	for _, cat := range order {
		summaries = append(summaries, KanjiCategorySummary{
			ID:        cat,
			LabelID:   FormatKanjiCategoryLabel(cat),
			JLPTLevel: levels[cat],
			Count:     counts[cat],
		})
	}
	return summaries
}

func shuffleKanji(items []models.KanjiCharacter) {
	rand.Shuffle(len(items), func(i, j int) {
		items[i], items[j] = items[j], items[i]
	})
}

func sampleKanjiFromPool(pool []models.KanjiCharacter, targetCount int) []models.KanjiCharacter {
	if len(pool) == 0 {
		return nil
	}
	if targetCount <= 0 {
		targetCount = len(pool)
	}

	result := make([]models.KanjiCharacter, 0, targetCount)
	for len(result) < targetCount {
		round := make([]models.KanjiCharacter, len(pool))
		copy(round, pool)
		shuffleKanji(round)

		if len(result) > 0 && len(round) > 1 && round[0].ID == result[len(result)-1].ID {
			swapIdx := 1 + rand.IntN(len(round)-1)
			round[0], round[swapIdx] = round[swapIdx], round[0]
		}

		remaining := targetCount - len(result)
		if remaining < len(round) {
			round = round[:remaining]
		}
		result = append(result, round...)
	}
	return result
}

type vocabCandidate struct {
	kanji   models.KanjiCharacter
	example models.KanjiVocabExample
}

func sampleVocabFromPool(pool []models.KanjiCharacter, targetCount int) []vocabCandidate {
	var allExamples []vocabCandidate
	for _, k := range pool {
		for _, ex := range k.Examples {
			allExamples = append(allExamples, vocabCandidate{kanji: k, example: ex})
		}
	}
	if len(allExamples) == 0 {
		return nil
	}
	if targetCount <= 0 {
		targetCount = len(allExamples)
	}

	result := make([]vocabCandidate, 0, targetCount)
	for len(result) < targetCount {
		round := make([]vocabCandidate, len(allExamples))
		copy(round, allExamples)
		rand.Shuffle(len(round), func(i, j int) {
			round[i], round[j] = round[j], round[i]
		})

		if len(result) > 0 && len(round) > 1 && round[0].example.ID == result[len(result)-1].example.ID {
			swapIdx := 1 + rand.IntN(len(round)-1)
			round[0], round[swapIdx] = round[swapIdx], round[0]
		}

		remaining := targetCount - len(result)
		if remaining < len(round) {
			round = round[:remaining]
		}
		result = append(result, round...)
	}
	return result
}

func buildDistinctOptions(target string, candidateSets ...[]string) []string {
	options := make([]string, 0, 4)
	used := make(map[string]bool, 4)
	if target != "" {
		options = append(options, target)
		used[target] = true
	}

	for _, candidates := range candidateSets {
		if len(options) >= 4 || len(candidates) == 0 {
			continue
		}
		shuffled := make([]string, len(candidates))
		copy(shuffled, candidates)
		rand.Shuffle(len(shuffled), func(i, j int) {
			shuffled[i], shuffled[j] = shuffled[j], shuffled[i]
		})
		for _, cand := range shuffled {
			val := strings.TrimSpace(cand)
			if val == "" || used[val] {
				continue
			}
			options = append(options, val)
			used[val] = true
			if len(options) == 4 {
				break
			}
		}
	}

	rand.Shuffle(len(options), func(i, j int) {
		options[i], options[j] = options[j], options[i]
	})
	return options
}

func extractStringsFromKanji(pool []models.KanjiCharacter, extract func(models.KanjiCharacter) string) []string {
	res := make([]string, 0, len(pool))
	for _, k := range pool {
		if v := strings.TrimSpace(extract(k)); v != "" {
			res = append(res, v)
		}
	}
	return res
}

func primaryRomajiToken(romajiList string) string {
	for _, part := range strings.Split(romajiList, ",") {
		trimmed := strings.TrimSpace(part)
		if trimmed != "" {
			return trimmed
		}
	}
	return strings.TrimSpace(romajiList)
}

func buildKanjiReadingExpectedRomaji(k models.KanjiCharacter, readingType string) string {
	if readingType == "onyomi" {
		return primaryRomajiToken(k.OnyomiRomaji)
	}
	if readingType == "kunyomi" {
		return primaryRomajiToken(k.KunyomiRomaji)
	}
	return ""
}

func buildKanjiSummaryRomaji(k models.KanjiCharacter) string {
	parts := make([]string, 0, 2)
	if k.KunyomiRomaji != "" {
		parts = append(parts, "Kun: "+k.KunyomiRomaji)
	}
	if k.OnyomiRomaji != "" {
		parts = append(parts, "On: "+k.OnyomiRomaji)
	}
	return strings.Join(parts, " · ")
}

func pickReadingType(k models.KanjiCharacter, toggle bool) (string, bool) {
	hasKun := strings.TrimSpace(k.QuizKunyomi) != ""
	hasOn := strings.TrimSpace(k.QuizOnyomi) != ""
	switch {
	case hasKun && hasOn:
		if toggle {
			return "onyomi", true
		}
		return "kunyomi", true
	case hasKun:
		return "kunyomi", true
	case hasOn:
		return "onyomi", true
	default:
		return "", false
	}
}

// GenerateKanjiQuiz generates a JLPT N5 multiple-choice Kanji exam without answer keys or Romaji.
func GenerateKanjiQuiz(db *gorm.DB, userID uint, req GenerateKanjiQuizRequest) (*GeneratedKanjiQuizResponse, error) {
	category, questionType, err := normalizeKanjiQuizConfig(req.Category, req.QuestionType)
	if err != nil {
		return nil, err
	}
	if req.QuestionCount < 0 || req.QuestionCount > maxQuestionCount {
		return nil, ErrInvalidInput
	}
	timerMode, timeLimitSeconds, err := NormalizeTimerConfig(req.TimerMode, req.TimeLimitSeconds)
	if err != nil {
		return nil, err
	}

	var allKanji []models.KanjiCharacter
	if err := db.Preload("Examples", func(tx *gorm.DB) *gorm.DB {
		return tx.Order("sort_order ASC, id ASC")
	}).Order("sort_order ASC, id ASC").Find(&allKanji).Error; err != nil {
		return nil, err
	}
	if len(allKanji) == 0 {
		return nil, ErrNoMatchingKanji
	}

	kanjiByID := make(map[uint]models.KanjiCharacter, len(allKanji))
	for _, k := range allKanji {
		kanjiByID[k.ID] = k
	}

	var filteredPool []models.KanjiCharacter
	switch {
	case len(req.KanjiIDs) > 0:
		seenIDs := make(map[uint]bool, len(req.KanjiIDs))
		for _, id := range req.KanjiIDs {
			if seenIDs[id] {
				continue
			}
			if k, ok := kanjiByID[id]; ok {
				seenIDs[id] = true
				filteredPool = append(filteredPool, k)
			}
		}
		if len(filteredPool) == 0 {
			return nil, ErrNoMatchingKanji
		}

	case req.WeaknessDrill:
		type weakRow struct {
			KanjiID uint
		}
		var weakRows []weakRow
		query := db.Table("kanji_quiz_answers kqa").
			Select("kqa.kanji_id AS kanji_id").
			Joins("JOIN quiz_attempts qatt ON qatt.id = kqa.attempt_id").
			Joins("JOIN kanji_characters kc ON kc.id = kqa.kanji_id").
			Where("qatt.user_id = ?", userID)
		if category != "all" {
			query = query.Where("kc.category = ?", category)
		}
		if err := query.
			Group("kqa.kanji_id").
			Having("SUM(CASE WHEN kqa.is_correct = 0 THEN 1 ELSE 0 END) > 0").
			Order("(CAST(SUM(CASE WHEN kqa.is_correct = 1 THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*)) ASC, SUM(CASE WHEN kqa.is_correct = 0 THEN 1 ELSE 0 END) DESC").
			Scan(&weakRows).Error; err != nil {
			return nil, err
		}
		if len(weakRows) == 0 {
			return nil, ErrNoWeakKanji
		}
		for _, r := range weakRows {
			if k, ok := kanjiByID[r.KanjiID]; ok {
				filteredPool = append(filteredPool, k)
			}
		}
		if req.QuestionCount > 0 && req.QuestionCount < len(filteredPool) {
			filteredPool = filteredPool[:req.QuestionCount]
		}

	default:
		for _, k := range allKanji {
			if category != "all" && k.Category != category {
				continue
			}
			filteredPool = append(filteredPool, k)
		}
		if len(filteredPool) == 0 {
			return nil, ErrNoMatchingKanji
		}
	}

	buildQuestionForItem := func(qNum int, k models.KanjiCharacter, qType string, vocabEx *models.KanjiVocabExample, readingToggle bool) KanjiQuestionDTO {
		switch qType {
		case "kanji_to_meaning":
			return KanjiQuestionDTO{
				QuestionNumber: qNum,
				KanjiID:        k.ID,
				QuestionType:   "kanji_to_meaning",
				PromptText:     k.Character,
				Category:       k.Category,
				Options: buildDistinctOptions(
					k.MeaningID,
					extractStringsFromKanji(filteredPool, func(c models.KanjiCharacter) string { return c.MeaningID }),
					extractStringsFromKanji(allKanji, func(c models.KanjiCharacter) string { return c.MeaningID }),
				),
			}

		case "meaning_to_kanji":
			return KanjiQuestionDTO{
				QuestionNumber: qNum,
				KanjiID:        k.ID,
				QuestionType:   "meaning_to_kanji",
				PromptText:     k.MeaningID,
				Category:       k.Category,
				Options: buildDistinctOptions(
					k.Character,
					extractStringsFromKanji(filteredPool, func(c models.KanjiCharacter) string { return c.Character }),
					extractStringsFromKanji(allKanji, func(c models.KanjiCharacter) string { return c.Character }),
				),
			}

		case "kanji_to_reading":
			rType, ok := pickReadingType(k, readingToggle)
			if !ok {
				// Fallback safe if a future kanji lacks readings
				return KanjiQuestionDTO{
					QuestionNumber: qNum,
					KanjiID:        k.ID,
					QuestionType:   "kanji_to_meaning",
					PromptText:     k.Character,
					Category:       k.Category,
					Options: buildDistinctOptions(
						k.MeaningID,
						extractStringsFromKanji(filteredPool, func(c models.KanjiCharacter) string { return c.MeaningID }),
						extractStringsFromKanji(allKanji, func(c models.KanjiCharacter) string { return c.MeaningID }),
					),
				}
			}
			targetReading := k.QuizKunyomi
			extractReading := func(c models.KanjiCharacter) string { return c.QuizKunyomi }
			if rType == "onyomi" {
				targetReading = k.QuizOnyomi
				extractReading = func(c models.KanjiCharacter) string { return c.QuizOnyomi }
			}
			return KanjiQuestionDTO{
				QuestionNumber: qNum,
				KanjiID:        k.ID,
				QuestionType:   "kanji_to_reading",
				ReadingType:    rType,
				PromptText:     k.Character,
				Category:       k.Category,
				Options: buildDistinctOptions(
					targetReading,
					extractStringsFromKanji(filteredPool, extractReading),
					extractStringsFromKanji(allKanji, extractReading),
				),
			}

		default: // "vocab_reading"
			ex := vocabEx
			if ex == nil && len(k.Examples) > 0 {
				chosen := k.Examples[rand.IntN(len(k.Examples))]
				ex = &chosen
			}
			if ex == nil {
				return KanjiQuestionDTO{
					QuestionNumber: qNum,
					KanjiID:        k.ID,
					QuestionType:   "kanji_to_meaning",
					PromptText:     k.Character,
					Category:       k.Category,
					Options: buildDistinctOptions(
						k.MeaningID,
						extractStringsFromKanji(filteredPool, func(c models.KanjiCharacter) string { return c.MeaningID }),
						extractStringsFromKanji(allKanji, func(c models.KanjiCharacter) string { return c.MeaningID }),
					),
				}
			}
			exID := ex.ID
			var customDistractors []string
			for _, d := range strings.Split(ex.Distractors, ",") {
				if trimmed := strings.TrimSpace(d); trimmed != "" {
					customDistractors = append(customDistractors, trimmed)
				}
			}
			var fallbackReadings []string
			for _, c := range allKanji {
				for _, otherEx := range c.Examples {
					fallbackReadings = append(fallbackReadings, otherEx.ReadingKana)
				}
			}
			return KanjiQuestionDTO{
				QuestionNumber: qNum,
				KanjiID:        k.ID,
				VocabExampleID: &exID,
				QuestionType:   "vocab_reading",
				PromptText:     ex.Word,
				PromptHint:     ex.MeaningID,
				Category:       k.Category,
				Options:        buildDistinctOptions(ex.ReadingKana, customDistractors, fallbackReadings),
			}
		}
	}

	var questions []KanjiQuestionDTO
	if questionType == "vocab_reading" {
		vocabSamples := sampleVocabFromPool(filteredPool, req.QuestionCount)
		if len(vocabSamples) == 0 {
			return nil, ErrNoMatchingKanji
		}
		questions = make([]KanjiQuestionDTO, 0, len(vocabSamples))
		for i, item := range vocabSamples {
			exCopy := item.example
			questions = append(questions, buildQuestionForItem(i+1, item.kanji, "vocab_reading", &exCopy, false))
		}
	} else {
		selectedKanji := sampleKanjiFromPool(filteredPool, req.QuestionCount)
		questions = make([]KanjiQuestionDTO, 0, len(selectedKanji))
		mixedCycle := []string{"kanji_to_meaning", "meaning_to_kanji", "kanji_to_reading", "vocab_reading"}
		startOffset := rand.IntN(len(mixedCycle))
		readingToggle := false

		for i, k := range selectedKanji {
			qType := questionType
			if questionType == "mixed" {
				qType = mixedCycle[(i+startOffset)%len(mixedCycle)]
				if qType == "vocab_reading" && len(k.Examples) == 0 {
					qType = "kanji_to_meaning"
				}
			}
			q := buildQuestionForItem(i+1, k, qType, nil, readingToggle)
			if q.QuestionType == "kanji_to_reading" {
				readingToggle = !readingToggle
			}
			questions = append(questions, q)
		}
	}

	return &GeneratedKanjiQuizResponse{
		Category:         category,
		QuestionType:     questionType,
		IsWeaknessDrill:  req.WeaknessDrill,
		TimerMode:        timerMode,
		TimeLimitSeconds: timeLimitSeconds,
		TotalQuestions:   len(questions),
		Questions:        questions,
	}, nil
}

// SubmitKanjiQuiz grades submitted JLPT N5 Kanji answers purely server-side and saves the attempt.
func SubmitKanjiQuiz(db *gorm.DB, userID uint, req SubmitKanjiQuizRequest) (*models.QuizAttempt, error) {
	if len(req.Answers) == 0 {
		return nil, errors.New("minimal harus ada satu jawaban soal")
	}

	category, questionType, err := normalizeKanjiQuizConfig(req.Category, req.QuestionType)
	if err != nil {
		return nil, err
	}
	timerMode, timeLimitSeconds, err := NormalizeTimerConfig(req.TimerMode, req.TimeLimitSeconds)
	if err != nil {
		return nil, err
	}

	kanjiIDs := make([]uint, 0, len(req.Answers))
	for _, ans := range req.Answers {
		kanjiIDs = append(kanjiIDs, ans.KanjiID)
	}

	var kanjiList []models.KanjiCharacter
	if err := db.Preload("Examples", func(tx *gorm.DB) *gorm.DB {
		return tx.Order("sort_order ASC, id ASC")
	}).Where("id IN ?", kanjiIDs).Find(&kanjiList).Error; err != nil {
		return nil, err
	}
	kanjiMap := make(map[uint]models.KanjiCharacter, len(kanjiList))
	for _, k := range kanjiList {
		kanjiMap[k.ID] = k
	}

	var correctCount, wrongCount, unansweredCount int
	gradedAnswers := make([]models.KanjiQuizAnswer, 0, len(req.Answers))
	loadedKanjiOrder := make([]models.KanjiCharacter, 0, len(req.Answers))

	for i, ans := range req.Answers {
		k, ok := kanjiMap[ans.KanjiID]
		if !ok {
			return nil, errors.New("karakter kanji tidak ditemukan")
		}

		qType := strings.ToLower(strings.TrimSpace(ans.QuestionType))
		if qType == "" && questionType != "mixed" {
			qType = questionType
		}
		if qType != "kanji_to_meaning" && qType != "meaning_to_kanji" && qType != "kanji_to_reading" && qType != "vocab_reading" {
			return nil, ErrInvalidInput
		}

		qNum := ans.QuestionNumber
		if qNum <= 0 {
			qNum = i + 1
		}

		var (
			promptText     string
			promptHint     string
			readingType    string
			expectedAnswer string
			expectedRomaji string
			vocabExID      *uint
		)

		switch qType {
		case "kanji_to_meaning":
			promptText = k.Character
			expectedAnswer = k.MeaningID
			expectedRomaji = buildKanjiSummaryRomaji(k)

		case "meaning_to_kanji":
			promptText = k.MeaningID
			expectedAnswer = k.Character
			expectedRomaji = buildKanjiSummaryRomaji(k)

		case "kanji_to_reading":
			rType := strings.ToLower(strings.TrimSpace(ans.ReadingType))
			if rType == "onyomi" && k.QuizOnyomi != "" {
				readingType = "onyomi"
				expectedAnswer = k.QuizOnyomi
			} else if rType == "kunyomi" && k.QuizKunyomi != "" {
				readingType = "kunyomi"
				expectedAnswer = k.QuizKunyomi
			} else {
				picked, pickedOK := pickReadingType(k, false)
				if !pickedOK {
					return nil, ErrInvalidInput
				}
				readingType = picked
				if picked == "onyomi" {
					expectedAnswer = k.QuizOnyomi
				} else {
					expectedAnswer = k.QuizKunyomi
				}
			}
			promptText = k.Character
			expectedRomaji = buildKanjiReadingExpectedRomaji(k, readingType)

		case "vocab_reading":
			if ans.VocabExampleID == nil {
				return nil, errors.New("referensi kosakata kanji tidak ditemukan")
			}
			var foundEx *models.KanjiVocabExample
			for idx := range k.Examples {
				if k.Examples[idx].ID == *ans.VocabExampleID {
					foundEx = &k.Examples[idx]
					break
				}
			}
			if foundEx == nil {
				return nil, errors.New("contoh kosakata kanji tidak valid")
			}
			exID := foundEx.ID
			vocabExID = &exID
			promptText = foundEx.Word
			promptHint = foundEx.MeaningID
			expectedAnswer = foundEx.ReadingKana
			expectedRomaji = foundEx.ReadingRomaji
		}

		trimmedAnswer := strings.TrimSpace(ans.UserAnswer)
		isAnswered := trimmedAnswer != ""
		isCorrect := isAnswered && trimmedAnswer == expectedAnswer

		if !isAnswered {
			unansweredCount++
		} else if isCorrect {
			correctCount++
		} else {
			wrongCount++
		}

		optionsBytes, _ := json.Marshal(ans.Options)
		if len(ans.Options) == 0 {
			optionsBytes = []byte("[]")
		}

		gradedAnswers = append(gradedAnswers, models.KanjiQuizAnswer{
			QuestionNumber: qNum,
			KanjiID:        k.ID,
			VocabExampleID: vocabExID,
			QuestionType:   qType,
			ReadingType:    readingType,
			PromptText:     promptText,
			PromptHint:     promptHint,
			ExpectedAnswer: expectedAnswer,
			ExpectedRomaji: expectedRomaji,
			UserAnswer:     trimmedAnswer,
			IsCorrect:      isCorrect,
			IsAnswered:     isAnswered,
			OptionsJSON:    string(optionsBytes),
		})
		loadedKanjiOrder = append(loadedKanjiOrder, k)
	}

	total := len(gradedAnswers)
	scorePercent := math.Round((float64(correctCount)/float64(total))*1000) / 10
	duration := max(req.DurationSeconds, 0)

	attempt := models.QuizAttempt{
		UserID:           userID,
		Subject:          "kanji",
		ScriptFilter:     "kanji",
		QuizMode:         "multiple_choice",
		Direction:        questionType,
		KanjiCategory:    category,
		IsWeaknessDrill:  req.IsWeaknessDrill,
		TimerMode:        timerMode,
		TimeLimitSeconds: timeLimitSeconds,
		PassedN5:         scorePercent >= N5PassingScore,
		TotalQuestions:   total,
		CorrectCount:     correctCount,
		WrongCount:       wrongCount,
		UnansweredCount:  unansweredCount,
		ScorePercent:     scorePercent,
		DurationSeconds:  duration,
		KanjiAnswers:     gradedAnswers,
	}

	if err := db.Transaction(func(tx *gorm.DB) error {
		return tx.Create(&attempt).Error
	}); err != nil {
		return nil, err
	}

	for i := range attempt.KanjiAnswers {
		attempt.KanjiAnswers[i].Kanji = loadedKanjiOrder[i]
	}

	return &attempt, nil
}
