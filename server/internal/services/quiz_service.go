package services

import (
	"encoding/json"
	"errors"
	"math"
	"math/rand/v2"
	"sort"
	"strings"

	"hiragana-katakana-test/server/internal/models"

	"gorm.io/gorm"
)

var (
	ErrNoWeakKana     = errors.New("belum ada huruf yang salah di riwayat ujianmu")
	ErrNoMatchingKana = errors.New("tidak ada huruf yang sesuai dengan filter yang dipilih")
	ErrInvalidInput   = errors.New("konfigurasi ujian tidak valid")
)

const maxQuestionCount = 200

var validRowGroups = map[string]bool{
	"a": true, "ka": true, "sa": true, "ta": true, "na": true,
	"ha": true, "ma": true, "ya": true, "ra": true, "wa": true,
}

type GenerateQuizRequest struct {
	ScriptFilter     string   `json:"script_filter"`
	QuizMode         string   `json:"quiz_mode"`
	Direction        string   `json:"direction"`
	RowGroups        []string `json:"row_groups"`
	QuestionCount    int      `json:"question_count"`
	WeaknessDrill    bool     `json:"weakness_drill"`
	KanaIDs          []uint   `json:"kana_ids"`
	TimerMode        string   `json:"timer_mode"`
	TimeLimitSeconds int      `json:"time_limit_seconds"`
}

type QuizQuestionDTO struct {
	QuestionNumber int      `json:"question_number"`
	KanaID         uint     `json:"kana_id"`
	PromptText     string   `json:"prompt_text"`
	PromptScript   string   `json:"prompt_script"`
	RowGroup       string   `json:"row_group"`
	Options        []string `json:"options,omitempty"`
}

type GeneratedQuizResponse struct {
	ScriptFilter     string            `json:"script_filter"`
	QuizMode         string            `json:"quiz_mode"`
	Direction        string            `json:"direction"`
	IsWeaknessDrill  bool              `json:"is_weakness_drill"`
	RowGroups        []string          `json:"row_groups"`
	TimerMode        string            `json:"timer_mode"`
	TimeLimitSeconds int               `json:"time_limit_seconds"`
	TotalQuestions   int               `json:"total_questions"`
	Questions        []QuizQuestionDTO `json:"questions"`
}

type SubmitAnswerInput struct {
	QuestionNumber int      `json:"question_number"`
	KanaID         uint     `json:"kana_id"`
	Options        []string `json:"options,omitempty"`
	UserAnswer     string   `json:"user_answer"`
}

type SubmitQuizRequest struct {
	ScriptFilter     string              `json:"script_filter"`
	QuizMode         string              `json:"quiz_mode"`
	Direction        string              `json:"direction"`
	IsWeaknessDrill  bool                `json:"is_weakness_drill"`
	RowGroups        []string            `json:"row_groups"`
	TimerMode        string              `json:"timer_mode"`
	TimeLimitSeconds int                 `json:"time_limit_seconds"`
	DurationSeconds  int                 `json:"duration_seconds"`
	Answers          []SubmitAnswerInput `json:"answers"`
}

type KanaStat struct {
	KanaID          uint    `json:"kana_id"`
	TotalAttempts   int     `json:"total_attempts"`
	CorrectCount    int     `json:"correct_count"`
	WrongCount      int     `json:"wrong_count"`
	AccuracyPercent float64 `json:"accuracy_percent"`
}

type WeakKanaItem struct {
	Kana            models.KanaCharacter `json:"kana"`
	TotalAttempts   int                  `json:"total_attempts"`
	CorrectCount    int                  `json:"correct_count"`
	WrongCount      int                  `json:"wrong_count"`
	AccuracyPercent float64              `json:"accuracy_percent"`
}

type N5PillarProgress struct {
	ID              string   `json:"id"`
	Label           string   `json:"label"`
	MasteredCount   int      `json:"mastered_count"`
	TotalCount      int      `json:"total_count"`
	MasteryPercent  float64  `json:"mastery_percent"`
	AverageAccuracy *float64 `json:"average_accuracy"`
}

type N5ReadinessSummary struct {
	OverallPercent     float64            `json:"overall_percent"`
	TotalMasteredItems int                `json:"total_mastered_items"`
	TotalActiveItems   int                `json:"total_active_items"`
	PassingThreshold   float64            `json:"passing_threshold"`
	Pillars            []N5PillarProgress `json:"pillars"`
}

type OverviewStatsResponse struct {
	TotalAttempts          int                  `json:"total_attempts"`
	AverageScore           float64              `json:"average_score"`
	BestScore              float64              `json:"best_score"`
	TotalQuestionsAnswered int                  `json:"total_questions_answered"`
	HiraganaAccuracy       *float64             `json:"hiragana_accuracy"`
	KatakanaAccuracy       *float64             `json:"katakana_accuracy"`
	KanjiAccuracy          *float64             `json:"kanji_accuracy"`
	WeakestKana            []WeakKanaItem       `json:"weakest_kana"`
	TotalWeakKanaCount     int                  `json:"total_weak_kana_count"`
	WeakestKanji           []WeakKanjiItem      `json:"weakest_kanji"`
	TotalWeakKanjiCount    int                  `json:"total_weak_kanji_count"`
	N5Readiness            N5ReadinessSummary   `json:"n5_readiness"`
	RecentAttempts         []models.QuizAttempt `json:"recent_attempts"`
}

// GradeAnswer evaluates a single user answer against a KanaCharacter and direction.
func GradeAnswer(kana models.KanaCharacter, direction, userAnswer string) (isAnswered bool, isCorrect bool, expected string) {
	trimmed := strings.TrimSpace(userAnswer)
	if direction == "romaji_to_kana" {
		expected = kana.Character
		if trimmed == "" {
			return false, false, expected
		}
		return true, trimmed == kana.Character, expected
	}

	expected = kana.Romaji
	if trimmed == "" {
		return false, false, expected
	}

	normalized := strings.ToLower(trimmed)
	if normalized == strings.ToLower(kana.Romaji) {
		return true, true, expected
	}

	for _, alt := range strings.Split(kana.AltRomaji, ",") {
		altNormalized := strings.ToLower(strings.TrimSpace(alt))
		if altNormalized != "" && normalized == altNormalized {
			return true, true, expected
		}
	}

	return true, false, expected
}

func normalizeQuizConfig(scriptFilter, quizMode, direction string) (string, string, string, error) {
	if scriptFilter == "" {
		scriptFilter = "hiragana"
	}
	if scriptFilter != "hiragana" && scriptFilter != "katakana" && scriptFilter != "mixed" {
		return "", "", "", ErrInvalidInput
	}

	if quizMode == "" {
		quizMode = "multiple_choice"
	}
	if quizMode != "multiple_choice" && quizMode != "typing" {
		return "", "", "", ErrInvalidInput
	}

	if direction == "" {
		direction = "kana_to_romaji"
	}
	if direction != "kana_to_romaji" && direction != "romaji_to_kana" {
		return "", "", "", ErrInvalidInput
	}

	// Mode ketik selalu Kana -> Romaji agar pengguna tidak perlu IME Jepang.
	if quizMode == "typing" {
		direction = "kana_to_romaji"
	}

	return scriptFilter, quizMode, direction, nil
}

func normalizeRowGroups(raw []string) ([]string, map[string]bool) {
	seen := make(map[string]bool)
	result := make([]string, 0, len(raw))
	for _, g := range raw {
		g = strings.ToLower(strings.TrimSpace(g))
		if validRowGroups[g] && !seen[g] {
			seen[g] = true
			result = append(result, g)
		}
	}
	return result, seen
}

func shuffleKana(items []models.KanaCharacter) {
	rand.Shuffle(len(items), func(i, j int) {
		items[i], items[j] = items[j], items[i]
	})
}

func sampleQuestionsFromPool(pool []models.KanaCharacter, targetCount int) []models.KanaCharacter {
	if len(pool) == 0 {
		return nil
	}
	if targetCount <= 0 {
		targetCount = len(pool)
	}

	result := make([]models.KanaCharacter, 0, targetCount)
	for len(result) < targetCount {
		round := make([]models.KanaCharacter, len(pool))
		copy(round, pool)
		shuffleKana(round)

		// Cegah huruf yang sama muncul dua kali berturut-turut di batas putaran acakan.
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

func buildOptions(target models.KanaCharacter, direction string, preferredPool []models.KanaCharacter, allKana []models.KanaCharacter) []string {
	optionValue := func(c models.KanaCharacter) string {
		if direction == "romaji_to_kana" {
			return c.Character
		}
		return c.Romaji
	}

	usedKey := func(val string) string {
		if direction == "romaji_to_kana" {
			return val
		}
		return strings.ToLower(val)
	}

	options := make([]string, 0, 4)
	used := make(map[string]bool, 4)

	targetVal := optionValue(target)
	options = append(options, targetVal)
	used[usedKey(targetVal)] = true

	if direction != "romaji_to_kana" && target.AltRomaji != "" {
		for _, alt := range strings.Split(target.AltRomaji, ",") {
			altNorm := strings.ToLower(strings.TrimSpace(alt))
			if altNorm != "" {
				used[altNorm] = true
			}
		}
	}

	appendFrom := func(source []models.KanaCharacter, predicate func(models.KanaCharacter) bool) {
		if len(options) >= 4 || len(source) == 0 {
			return
		}
		candidates := make([]models.KanaCharacter, len(source))
		copy(candidates, source)
		shuffleKana(candidates)

		for _, c := range candidates {
			if !predicate(c) {
				continue
			}
			val := optionValue(c)
			key := usedKey(val)
			if used[key] {
				continue
			}
			options = append(options, val)
			used[key] = true
			if len(options) == 4 {
				return
			}
		}
	}

	// 1. Prioritaskan pengecoh dari baris/pool yang dipilih user pada aksara yang sama.
	appendFrom(preferredPool, func(c models.KanaCharacter) bool {
		return c.Script == target.Script
	})

	// 2. Untuk mode campur pada pool kecil (mis. latihan huruf salah), boleh ambil dari pool terpilih lintas aksara pada arah Kana -> Romaji.
	if direction != "romaji_to_kana" {
		appendFrom(preferredPool, func(models.KanaCharacter) bool {
			return true
		})
	}

	// 3. Jika belum genap 4 opsi (mis. latihan sebagian huruf), cari dari baris yang sama di semua kana.
	appendFrom(allKana, func(c models.KanaCharacter) bool {
		return c.Script == target.Script && c.RowGroup == target.RowGroup
	})

	// 4. Untuk baris berisi 3 huruf (ya / wa), lengkapi opsi ke-4 dari aksara yang sama.
	appendFrom(allKana, func(c models.KanaCharacter) bool {
		return c.Script == target.Script
	})

	// 5. Jaring pengaman terakhir untuk Kana -> Romaji jika masih kurang dari 4 opsi.
	if direction != "romaji_to_kana" {
		appendFrom(allKana, func(models.KanaCharacter) bool {
			return true
		})
	}

	rand.Shuffle(len(options), func(i, j int) {
		options[i], options[j] = options[j], options[i]
	})
	return options
}

// GenerateQuiz creates an exam question set without revealing answer keys.
func GenerateQuiz(db *gorm.DB, userID uint, req GenerateQuizRequest) (*GeneratedQuizResponse, error) {
	scriptFilter, quizMode, direction, err := normalizeQuizConfig(req.ScriptFilter, req.QuizMode, req.Direction)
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

	var allKana []models.KanaCharacter
	if err := db.Order("script ASC, sort_order ASC").Find(&allKana).Error; err != nil {
		return nil, err
	}
	if len(allKana) == 0 {
		return nil, ErrNoMatchingKana
	}

	kanaByID := make(map[uint]models.KanaCharacter, len(allKana))
	for _, k := range allKana {
		kanaByID[k.ID] = k
	}

	rowGroups, rowSet := normalizeRowGroups(req.RowGroups)
	var filteredPool []models.KanaCharacter
	var selectedKana []models.KanaCharacter

	switch {
	case len(req.KanaIDs) > 0:
		seenIDs := make(map[uint]bool, len(req.KanaIDs))
		scriptsSeen := make(map[string]bool, 2)
		for _, id := range req.KanaIDs {
			if seenIDs[id] {
				continue
			}
			if k, ok := kanaByID[id]; ok {
				seenIDs[id] = true
				scriptsSeen[k.Script] = true
				filteredPool = append(filteredPool, k)
			}
		}
		if len(filteredPool) == 0 {
			return nil, ErrNoMatchingKana
		}
		if len(scriptsSeen) > 1 {
			scriptFilter = "mixed"
		} else if scriptsSeen["hiragana"] {
			scriptFilter = "hiragana"
		} else if scriptsSeen["katakana"] {
			scriptFilter = "katakana"
		}
		selectedKana = sampleQuestionsFromPool(filteredPool, req.QuestionCount)

	case req.WeaknessDrill:
		type weakRow struct {
			KanaID uint
		}
		var weakRows []weakRow
		query := db.Table("quiz_answers qa").
			Select("qa.kana_id AS kana_id").
			Joins("JOIN quiz_attempts qatt ON qatt.id = qa.attempt_id").
			Joins("JOIN kana_characters kc ON kc.id = qa.kana_id").
			Where("qatt.user_id = ?", userID)
		if scriptFilter != "mixed" {
			query = query.Where("kc.script = ?", scriptFilter)
		}
		if len(rowGroups) > 0 {
			query = query.Where("kc.row_group IN ?", rowGroups)
		}
		if err := query.
			Group("qa.kana_id").
			Having("SUM(CASE WHEN qa.is_correct = 0 THEN 1 ELSE 0 END) > 0").
			Order("(CAST(SUM(CASE WHEN qa.is_correct = 1 THEN 1 ELSE 0 END) AS FLOAT) / COUNT(*)) ASC, SUM(CASE WHEN qa.is_correct = 0 THEN 1 ELSE 0 END) DESC").
			Scan(&weakRows).Error; err != nil {
			return nil, err
		}
		if len(weakRows) == 0 {
			return nil, ErrNoWeakKana
		}
		for _, r := range weakRows {
			if k, ok := kanaByID[r.KanaID]; ok {
				filteredPool = append(filteredPool, k)
			}
		}
		if req.QuestionCount > 0 && req.QuestionCount < len(filteredPool) {
			selectedKana = sampleQuestionsFromPool(filteredPool[:req.QuestionCount], req.QuestionCount)
		} else {
			selectedKana = sampleQuestionsFromPool(filteredPool, req.QuestionCount)
		}

	default:
		for _, k := range allKana {
			if scriptFilter != "mixed" && k.Script != scriptFilter {
				continue
			}
			if len(rowSet) > 0 && !rowSet[k.RowGroup] {
				continue
			}
			filteredPool = append(filteredPool, k)
		}
		if len(filteredPool) == 0 {
			return nil, ErrNoMatchingKana
		}
		selectedKana = sampleQuestionsFromPool(filteredPool, req.QuestionCount)
	}

	questions := make([]QuizQuestionDTO, 0, len(selectedKana))
	for i, k := range selectedKana {
		promptText := k.Character
		if direction == "romaji_to_kana" {
			promptText = k.Romaji
		}

		q := QuizQuestionDTO{
			QuestionNumber: i + 1,
			KanaID:         k.ID,
			PromptText:     promptText,
			PromptScript:   k.Script,
			RowGroup:       k.RowGroup,
		}
		if quizMode == "multiple_choice" {
			q.Options = buildOptions(k, direction, filteredPool, allKana)
		}
		questions = append(questions, q)
	}

	return &GeneratedQuizResponse{
		ScriptFilter:     scriptFilter,
		QuizMode:         quizMode,
		Direction:        direction,
		IsWeaknessDrill:  req.WeaknessDrill,
		RowGroups:        rowGroups,
		TimerMode:        timerMode,
		TimeLimitSeconds: timeLimitSeconds,
		TotalQuestions:   len(questions),
		Questions:        questions,
	}, nil
}

// SubmitQuiz grades all submitted exam answers and persists the attempt in MySQL.
func SubmitQuiz(db *gorm.DB, userID uint, req SubmitQuizRequest) (*models.QuizAttempt, error) {
	if len(req.Answers) == 0 {
		return nil, errors.New("minimal harus ada satu jawaban soal")
	}

	scriptFilter, quizMode, direction, err := normalizeQuizConfig(req.ScriptFilter, req.QuizMode, req.Direction)
	if err != nil {
		return nil, err
	}
	timerMode, timeLimitSeconds, err := NormalizeTimerConfig(req.TimerMode, req.TimeLimitSeconds)
	if err != nil {
		return nil, err
	}

	kanaIDs := make([]uint, 0, len(req.Answers))
	for _, ans := range req.Answers {
		kanaIDs = append(kanaIDs, ans.KanaID)
	}

	var kanaList []models.KanaCharacter
	if err := db.Where("id IN ?", kanaIDs).Find(&kanaList).Error; err != nil {
		return nil, err
	}
	kanaMap := make(map[uint]models.KanaCharacter, len(kanaList))
	for _, k := range kanaList {
		kanaMap[k.ID] = k
	}

	var correctCount, wrongCount, unansweredCount int
	gradedAnswers := make([]models.QuizAnswer, 0, len(req.Answers))

	for i, ans := range req.Answers {
		k, ok := kanaMap[ans.KanaID]
		if !ok {
			return nil, errors.New("karakter kana tidak ditemukan")
		}

		qNum := ans.QuestionNumber
		if qNum <= 0 {
			qNum = i + 1
		}

		isAnswered, isCorrect, expected := GradeAnswer(k, direction, ans.UserAnswer)
		if !isAnswered {
			unansweredCount++
		} else if isCorrect {
			correctCount++
		} else {
			wrongCount++
		}

		promptText := k.Character
		if direction == "romaji_to_kana" {
			promptText = k.Romaji
		}

		optionsBytes, _ := json.Marshal(ans.Options)
		if len(ans.Options) == 0 {
			optionsBytes = []byte("[]")
		}

		gradedAnswers = append(gradedAnswers, models.QuizAnswer{
			QuestionNumber: qNum,
			KanaID:         k.ID,
			Kana:           k,
			PromptText:     promptText,
			PromptScript:   k.Script,
			ExpectedAnswer: expected,
			UserAnswer:     strings.TrimSpace(ans.UserAnswer),
			IsCorrect:      isCorrect,
			IsAnswered:     isAnswered,
			OptionsJSON:    string(optionsBytes),
		})
	}

	total := len(gradedAnswers)
	scorePercent := math.Round((float64(correctCount)/float64(total))*1000) / 10
	duration := max(req.DurationSeconds, 0)
	rowGroups, _ := normalizeRowGroups(req.RowGroups)

	attempt := models.QuizAttempt{
		UserID:           userID,
		Subject:          "kana",
		ScriptFilter:     scriptFilter,
		QuizMode:         quizMode,
		Direction:        direction,
		IsWeaknessDrill:  req.IsWeaknessDrill,
		RowGroups:        strings.Join(rowGroups, ","),
		TimerMode:        timerMode,
		TimeLimitSeconds: timeLimitSeconds,
		PassedN5:         scorePercent >= N5PassingScore,
		TotalQuestions:   total,
		CorrectCount:     correctCount,
		WrongCount:       wrongCount,
		UnansweredCount:  unansweredCount,
		ScorePercent:     scorePercent,
		DurationSeconds:  duration,
		Answers:          gradedAnswers,
	}

	err = db.Transaction(func(tx *gorm.DB) error {
		return tx.Create(&attempt).Error
	})
	if err != nil {
		return nil, err
	}

	return &attempt, nil
}

// GetUserKanaStats aggregates per-character accuracy for a user.
func GetUserKanaStats(db *gorm.DB, userID uint) (map[uint]KanaStat, error) {
	type rawStat struct {
		KanaID        uint
		TotalAttempts int
		CorrectCount  int
		WrongCount    int
	}

	var rows []rawStat
	err := db.Table("quiz_answers qa").
		Select(`
			qa.kana_id AS kana_id,
			COUNT(*) AS total_attempts,
			SUM(CASE WHEN qa.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
			SUM(CASE WHEN qa.is_correct = 0 THEN 1 ELSE 0 END) AS wrong_count
		`).
		Joins("JOIN quiz_attempts qatt ON qatt.id = qa.attempt_id").
		Where("qatt.user_id = ?", userID).
		Group("qa.kana_id").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	stats := make(map[uint]KanaStat, len(rows))
	for _, r := range rows {
		acc := 0.0
		if r.TotalAttempts > 0 {
			acc = math.Round((float64(r.CorrectCount)/float64(r.TotalAttempts))*1000) / 10
		}
		stats[r.KanaID] = KanaStat{
			KanaID:          r.KanaID,
			TotalAttempts:   r.TotalAttempts,
			CorrectCount:    r.CorrectCount,
			WrongCount:      r.WrongCount,
			AccuracyPercent: acc,
		}
	}

	return stats, nil
}

func buildN5Pillar(id, label string, masteredCount, totalCount int, avgAccuracy *float64) N5PillarProgress {
	masteryPercent := 0.0
	if totalCount > 0 {
		masteryPercent = math.Round((float64(masteredCount)/float64(totalCount))*1000) / 10
	}
	return N5PillarProgress{
		ID:              id,
		Label:           label,
		MasteredCount:   masteredCount,
		TotalCount:      totalCount,
		MasteryPercent:  masteryPercent,
		AverageAccuracy: avgAccuracy,
	}
}

// GetOverviewStats builds dashboard statistics, weakest characters, N5 readiness, and recent quiz attempts.
func GetOverviewStats(db *gorm.DB, userID uint) (*OverviewStatsResponse, error) {
	type attemptAgg struct {
		TotalAttempts int
		AverageScore  float64
		BestScore     float64
		TotalQ        int
	}
	var agg attemptAgg
	err := db.Table("quiz_attempts").
		Select(`
			COUNT(*) AS total_attempts,
			COALESCE(AVG(score_percent), 0) AS average_score,
			COALESCE(MAX(score_percent), 0) AS best_score,
			COALESCE(SUM(total_questions), 0) AS total_q
		`).
		Where("user_id = ?", userID).
		Scan(&agg).Error
	if err != nil {
		return nil, err
	}

	type scriptAgg struct {
		Script       string
		TotalCount   int
		CorrectCount int
	}
	var scriptRows []scriptAgg
	err = db.Table("quiz_answers qa").
		Select(`
			kc.script AS script,
			COUNT(*) AS total_count,
			SUM(CASE WHEN qa.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count
		`).
		Joins("JOIN quiz_attempts qatt ON qatt.id = qa.attempt_id").
		Joins("JOIN kana_characters kc ON kc.id = qa.kana_id").
		Where("qatt.user_id = ?", userID).
		Group("kc.script").
		Scan(&scriptRows).Error
	if err != nil {
		return nil, err
	}

	var hiraganaAcc, katakanaAcc *float64
	for _, sr := range scriptRows {
		if sr.TotalCount == 0 {
			continue
		}
		acc := math.Round((float64(sr.CorrectCount)/float64(sr.TotalCount))*1000) / 10
		if sr.Script == "hiragana" {
			hiraganaAcc = &acc
		} else if sr.Script == "katakana" {
			katakanaAcc = &acc
		}
	}

	statsMap, err := GetUserKanaStats(db, userID)
	if err != nil {
		return nil, err
	}

	var allKana []models.KanaCharacter
	if err := db.Order("script ASC, sort_order ASC").Find(&allKana).Error; err != nil {
		return nil, err
	}

	var hiraganaTotal, hiraganaMastered, katakanaTotal, katakanaMastered int
	weakItems := make([]WeakKanaItem, 0)
	for _, k := range allKana {
		st, ok := statsMap[k.ID]
		isMastered := ok && st.TotalAttempts >= 1 && st.AccuracyPercent >= N5PassingScore
		if k.Script == "hiragana" {
			hiraganaTotal++
			if isMastered {
				hiraganaMastered++
			}
		} else if k.Script == "katakana" {
			katakanaTotal++
			if isMastered {
				katakanaMastered++
			}
		}

		if !ok || st.WrongCount == 0 {
			continue
		}
		weakItems = append(weakItems, WeakKanaItem{
			Kana:            k,
			TotalAttempts:   st.TotalAttempts,
			CorrectCount:    st.CorrectCount,
			WrongCount:      st.WrongCount,
			AccuracyPercent: st.AccuracyPercent,
		})
	}

	sort.Slice(weakItems, func(i, j int) bool {
		if weakItems[i].AccuracyPercent != weakItems[j].AccuracyPercent {
			return weakItems[i].AccuracyPercent < weakItems[j].AccuracyPercent
		}
		return weakItems[i].WrongCount > weakItems[j].WrongCount
	})

	totalWeakCount := len(weakItems)
	if len(weakItems) > 12 {
		weakItems = weakItems[:12]
	}

	// Kanji N5 stats & readiness
	type kanjiCatAgg struct {
		Category     string
		TotalCount   int
		CorrectCount int
	}
	var kanjiRows []kanjiCatAgg
	err = db.Table("kanji_quiz_answers kqa").
		Select(`
			kc.category AS category,
			COUNT(*) AS total_count,
			SUM(CASE WHEN kqa.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count
		`).
		Joins("JOIN quiz_attempts qatt ON qatt.id = kqa.attempt_id").
		Joins("JOIN kanji_characters kc ON kc.id = kqa.kanji_id").
		Where("qatt.user_id = ?", userID).
		Group("kc.category").
		Scan(&kanjiRows).Error
	if err != nil {
		return nil, err
	}

	var kanjiTotalCount, kanjiTotalCorrect int
	var kanjiNatureAcc *float64
	for _, kr := range kanjiRows {
		kanjiTotalCount += kr.TotalCount
		kanjiTotalCorrect += kr.CorrectCount
		if kr.Category == "nature" && kr.TotalCount > 0 {
			acc := math.Round((float64(kr.CorrectCount)/float64(kr.TotalCount))*1000) / 10
			kanjiNatureAcc = &acc
		}
	}

	var kanjiAcc *float64
	if kanjiTotalCount > 0 {
		acc := math.Round((float64(kanjiTotalCorrect)/float64(kanjiTotalCount))*1000) / 10
		kanjiAcc = &acc
	}

	kanjiStatsMap, err := GetUserKanjiStats(db, userID)
	if err != nil {
		return nil, err
	}

	var allKanji []models.KanjiCharacter
	if err := db.Order("sort_order ASC, id ASC").Find(&allKanji).Error; err != nil {
		return nil, err
	}

	var kanjiNatureTotal, kanjiNatureMastered int
	weakKanjiItems := make([]WeakKanjiItem, 0)
	for _, kj := range allKanji {
		st, ok := kanjiStatsMap[kj.ID]
		isMastered := ok && st.TotalAttempts >= 1 && st.AccuracyPercent >= N5PassingScore
		if kj.Category == "nature" {
			kanjiNatureTotal++
			if isMastered {
				kanjiNatureMastered++
			}
		}

		if !ok || st.WrongCount == 0 {
			continue
		}
		weakKanjiItems = append(weakKanjiItems, WeakKanjiItem{
			Kanji:           kj,
			TotalAttempts:   st.TotalAttempts,
			CorrectCount:    st.CorrectCount,
			WrongCount:      st.WrongCount,
			AccuracyPercent: st.AccuracyPercent,
		})
	}

	sort.Slice(weakKanjiItems, func(i, j int) bool {
		if weakKanjiItems[i].AccuracyPercent != weakKanjiItems[j].AccuracyPercent {
			return weakKanjiItems[i].AccuracyPercent < weakKanjiItems[j].AccuracyPercent
		}
		return weakKanjiItems[i].WrongCount > weakKanjiItems[j].WrongCount
	})

	totalWeakKanjiCount := len(weakKanjiItems)
	if len(weakKanjiItems) > 12 {
		weakKanjiItems = weakKanjiItems[:12]
	}

	pillars := []N5PillarProgress{
		buildN5Pillar("hiragana", "Hiragana", hiraganaMastered, hiraganaTotal, hiraganaAcc),
		buildN5Pillar("katakana", "Katakana", katakanaMastered, katakanaTotal, katakanaAcc),
		buildN5Pillar("kanji_nature", "Kanji Alam N5", kanjiNatureMastered, kanjiNatureTotal, kanjiNatureAcc),
	}

	var masterySum float64
	var totalMasteredItems, totalActiveItems int
	for _, p := range pillars {
		masterySum += p.MasteryPercent
		totalMasteredItems += p.MasteredCount
		totalActiveItems += p.TotalCount
	}
	overallReadiness := math.Round((masterySum/float64(len(pillars)))*10) / 10

	var recent []models.QuizAttempt
	if err := db.Where("user_id = ?", userID).Order("created_at DESC, id DESC").Limit(5).Find(&recent).Error; err != nil {
		return nil, err
	}
	if recent == nil {
		recent = []models.QuizAttempt{}
	}

	return &OverviewStatsResponse{
		TotalAttempts:          agg.TotalAttempts,
		AverageScore:           math.Round(agg.AverageScore*10) / 10,
		BestScore:              math.Round(agg.BestScore*10) / 10,
		TotalQuestionsAnswered: agg.TotalQ,
		HiraganaAccuracy:       hiraganaAcc,
		KatakanaAccuracy:       katakanaAcc,
		KanjiAccuracy:          kanjiAcc,
		WeakestKana:            weakItems,
		TotalWeakKanaCount:     totalWeakCount,
		WeakestKanji:           weakKanjiItems,
		TotalWeakKanjiCount:    totalWeakKanjiCount,
		N5Readiness: N5ReadinessSummary{
			OverallPercent:     overallReadiness,
			TotalMasteredItems: totalMasteredItems,
			TotalActiveItems:   totalActiveItems,
			PassingThreshold:   N5PassingScore,
			Pillars:            pillars,
		},
		RecentAttempts: recent,
	}, nil
}
