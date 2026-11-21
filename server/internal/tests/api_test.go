package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"hiragana-katakana-test/server/internal/config"
	"hiragana-katakana-test/server/internal/database"
	"hiragana-katakana-test/server/internal/models"
	"hiragana-katakana-test/server/internal/router"
	"hiragana-katakana-test/server/internal/services"

	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupTestEnv(t *testing.T) (*gorm.DB, *gin.Engine) {
	t.Helper()
	gin.SetMode(gin.TestMode)

	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("gagal membuka SQLite in-memory: %v", err)
	}

	if err := database.Migrate(db); err != nil {
		t.Fatalf("gagal migrasi schema test: %v", err)
	}
	if err := database.SeedKana(db); err != nil {
		t.Fatalf("gagal seed kana test: %v", err)
	}
	if err := database.SeedKanji(db); err != nil {
		t.Fatalf("gagal seed kanji test: %v", err)
	}

	cfg := &config.Config{
		Port:         "8080",
		JWTSecret:    "test-secret-key-minimum-32-characters-long",
		CORSOrigin:   "http://localhost:5173",
		CookieSecure: false,
	}

	return db, router.New(db, cfg)
}

func performJSONRequest(engine *gin.Engine, method, path string, payload any, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	var bodyReader *bytes.Reader
	if payload != nil {
		raw, _ := json.Marshal(payload)
		bodyReader = bytes.NewReader(raw)
	} else {
		bodyReader = bytes.NewReader(nil)
	}

	req := httptest.NewRequest(method, path, bodyReader)
	req.Header.Set("Content-Type", "application/json")
	for _, ck := range cookies {
		req.AddCookie(ck)
	}

	rec := httptest.NewRecorder()
	engine.ServeHTTP(rec, req)
	return rec
}

func registerUserAndGetCookie(t *testing.T, engine *gin.Engine, username, email, password string) (*http.Cookie, uint) {
	t.Helper()
	rec := performJSONRequest(engine, http.MethodPost, "/api/auth/register", map[string]string{
		"username": username,
		"email":    email,
		"password": password,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on register, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp struct {
		User models.User `json:"user"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("gagal parse response register: %v", err)
	}

	for _, ck := range rec.Result().Cookies() {
		if ck.Name == "kana_token" {
			return ck, resp.User.ID
		}
	}
	t.Fatalf("cookie kana_token tidak ditemukan saat register")
	return nil, 0
}

func TestSeedKanaCompleteness(t *testing.T) {
	db, _ := setupTestEnv(t)

	// Pastikan idempoten saat dipanggil dua kali.
	if err := database.SeedKana(db); err != nil {
		t.Fatalf("SeedKana kedua gagal: %v", err)
	}

	var all []models.KanaCharacter
	if err := db.Find(&all).Error; err != nil {
		t.Fatalf("gagal query kana_characters: %v", err)
	}

	if len(all) != 92 {
		t.Fatalf("expected 92 total kana characters, got %d", len(all))
	}

	hiraCount, kataCount := 0, 0
	for _, k := range all {
		if k.Script == "hiragana" {
			hiraCount++
		} else if k.Script == "katakana" {
			kataCount++
		}
		if k.GridRow < 0 || k.GridRow > 10 {
			t.Fatalf("grid_row out of range for %s: %d", k.Character, k.GridRow)
		}
		if k.GridCol < 0 || k.GridCol > 4 {
			t.Fatalf("grid_col out of range for %s: %d", k.Character, k.GridCol)
		}
	}

	if hiraCount != 46 || kataCount != 46 {
		t.Fatalf("expected 46 hiragana & 46 katakana, got %d & %d", hiraCount, kataCount)
	}
}

func TestGradeAnswerAliases(t *testing.T) {
	cases := []struct {
		name       string
		kana       models.KanaCharacter
		direction  string
		userAnswer string
		answered   bool
		correct    bool
		expected   string
	}{
		{
			name:       "shi canonical",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "し", Romaji: "shi", AltRomaji: "si"},
			direction:  "kana_to_romaji",
			userAnswer: "shi",
			answered:   true,
			correct:    true,
			expected:   "shi",
		},
		{
			name:       "si alias with whitespace and uppercase",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "し", Romaji: "shi", AltRomaji: "si"},
			direction:  "kana_to_romaji",
			userAnswer: "  SI  ",
			answered:   true,
			correct:    true,
			expected:   "shi",
		},
		{
			name:       "chi/ti alias",
			kana:       models.KanaCharacter{Script: "katakana", Character: "チ", Romaji: "chi", AltRomaji: "ti"},
			direction:  "kana_to_romaji",
			userAnswer: "ti",
			answered:   true,
			correct:    true,
			expected:   "chi",
		},
		{
			name:       "tsu/tu alias",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "つ", Romaji: "tsu", AltRomaji: "tu"},
			direction:  "kana_to_romaji",
			userAnswer: "tu",
			answered:   true,
			correct:    true,
			expected:   "tsu",
		},
		{
			name:       "fu/hu alias",
			kana:       models.KanaCharacter{Script: "katakana", Character: "フ", Romaji: "fu", AltRomaji: "hu"},
			direction:  "kana_to_romaji",
			userAnswer: "hu",
			answered:   true,
			correct:    true,
			expected:   "fu",
		},
		{
			name:       "wo/o alias",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "を", Romaji: "wo", AltRomaji: "o"},
			direction:  "kana_to_romaji",
			userAnswer: "o",
			answered:   true,
			correct:    true,
			expected:   "wo",
		},
		{
			name:       "n/nn alias",
			kana:       models.KanaCharacter{Script: "katakana", Character: "ン", Romaji: "n", AltRomaji: "nn"},
			direction:  "kana_to_romaji",
			userAnswer: "nn",
			answered:   true,
			correct:    true,
			expected:   "n",
		},
		{
			name:       "empty answer",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "あ", Romaji: "a"},
			direction:  "kana_to_romaji",
			userAnswer: "   ",
			answered:   false,
			correct:    false,
			expected:   "a",
		},
		{
			name:       "romaji_to_kana exact match",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "し", Romaji: "shi", AltRomaji: "si"},
			direction:  "romaji_to_kana",
			userAnswer: "し",
			answered:   true,
			correct:    true,
			expected:   "し",
		},
		{
			name:       "romaji_to_kana wrong script mismatch",
			kana:       models.KanaCharacter{Script: "hiragana", Character: "し", Romaji: "shi", AltRomaji: "si"},
			direction:  "romaji_to_kana",
			userAnswer: "シ",
			answered:   true,
			correct:    false,
			expected:   "し",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			ans, corr, exp := services.GradeAnswer(tc.kana, tc.direction, tc.userAnswer)
			if ans != tc.answered || corr != tc.correct || exp != tc.expected {
				t.Fatalf("got (answered=%v, correct=%v, expected=%q), want (%v, %v, %q)",
					ans, corr, exp, tc.answered, tc.correct, tc.expected)
			}
		})
	}
}

func TestAuthFlowAndIsolation(t *testing.T) {
	_, engine := setupTestEnv(t)

	// Unauthenticated request -> 401
	unauthRec := performJSONRequest(engine, http.MethodGet, "/api/auth/me", nil)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without cookie, got %d", unauthRec.Code)
	}

	cookieA, _ := registerUserAndGetCookie(t, engine, "budi_jp", "budi@example.com", "rahasia123")

	// Duplicate email or username (case-insensitive) -> 409
	dupRec := performJSONRequest(engine, http.MethodPost, "/api/auth/register", map[string]string{
		"username": "BUDI_JP",
		"email":    "other@example.com",
		"password": "password123",
	})
	if dupRec.Code != http.StatusConflict {
		t.Fatalf("expected 409 on duplicate username, got %d", dupRec.Code)
	}

	// /me with cookie -> 200
	meRec := performJSONRequest(engine, http.MethodGet, "/api/auth/me", nil, cookieA)
	if meRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /me, got %d: %s", meRec.Code, meRec.Body.String())
	}

	// Login via username -> 200
	loginUsernameRec := performJSONRequest(engine, http.MethodPost, "/api/auth/login", map[string]string{
		"identifier": "budi_jp",
		"password":   "rahasia123",
	})
	if loginUsernameRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on login via username, got %d", loginUsernameRec.Code)
	}

	// Login via email -> 200
	loginEmailRec := performJSONRequest(engine, http.MethodPost, "/api/auth/login", map[string]string{
		"identifier": "budi@example.com",
		"password":   "rahasia123",
	})
	if loginEmailRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on login via email, got %d", loginEmailRec.Code)
	}

	// Wrong password -> 401
	badLoginRec := performJSONRequest(engine, http.MethodPost, "/api/auth/login", map[string]string{
		"identifier": "budi@example.com",
		"password":   "salah",
	})
	if badLoginRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on wrong password, got %d", badLoginRec.Code)
	}

	// Logout -> clears cookie
	logoutRec := performJSONRequest(engine, http.MethodPost, "/api/auth/logout", nil, cookieA)
	if logoutRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on logout, got %d", logoutRec.Code)
	}
	cleared := false
	for _, ck := range logoutRec.Result().Cookies() {
		if ck.Name == "kana_token" && ck.MaxAge < 0 {
			cleared = true
		}
	}
	if !cleared {
		t.Fatalf("expected kana_token cookie to be cleared on logout")
	}
}

func TestQuizFullLifecycleAndWeaknessDrill(t *testing.T) {
	db, engine := setupTestEnv(t)

	cookieA, _ := registerUserAndGetCookie(t, engine, "user_a", "a@example.com", "password123")
	cookieB, _ := registerUserAndGetCookie(t, engine, "user_b", "b@example.com", "password123")

	// 1a. Generate Multiple Choice dengan row_group "ya" (question_count=0 -> semua 3 huruf) dan tetap 4 opsi unik.
	genYaAllRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "hiragana",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"row_groups":     []string{"ya"},
		"question_count": 0,
	}, cookieA)
	if genYaAllRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on generate ya row (all), got %d: %s", genYaAllRec.Code, genYaAllRec.Body.String())
	}

	var genYaAll services.GeneratedQuizResponse
	if err := json.Unmarshal(genYaAllRec.Body.Bytes(), &genYaAll); err != nil {
		t.Fatalf("gagal decode generate ya (all): %v", err)
	}
	if genYaAll.TotalQuestions != 3 {
		t.Fatalf("expected 3 questions for row ya when question_count=0, got %d", genYaAll.TotalQuestions)
	}

	// 1b. Generate Multiple Choice dengan row_group "ya" (hanya 3 huruf) dan question_count=10: harus mengembalikan 10 soal & 4 opsi unik berisi seluruh huruf baris ya!
	genYaRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "hiragana",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"row_groups":     []string{"ya"},
		"question_count": 10,
	}, cookieA)
	if genYaRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on generate ya row, got %d: %s", genYaRec.Code, genYaRec.Body.String())
	}

	var genYa services.GeneratedQuizResponse
	if err := json.Unmarshal(genYaRec.Body.Bytes(), &genYa); err != nil {
		t.Fatalf("gagal decode generate ya: %v", err)
	}
	if genYa.TotalQuestions != 10 {
		t.Fatalf("expected 10 questions for row ya when question_count=10, got %d", genYa.TotalQuestions)
	}
	for i, q := range genYa.Questions {
		if i > 0 && q.KanaID == genYa.Questions[i-1].KanaID {
			t.Fatalf("consecutive duplicate kana_id %d at question %d", q.KanaID, q.QuestionNumber)
		}
		if len(q.Options) != 4 {
			t.Fatalf("expected 4 options even for small row group, got %d", len(q.Options))
		}
		seen := map[string]bool{}
		for _, opt := range q.Options {
			if seen[opt] {
				t.Fatalf("duplicate option %q in question %d", opt, q.QuestionNumber)
			}
			seen[opt] = true
		}
		for _, yaRomaji := range []string{"ya", "yu", "yo"} {
			if !seen[yaRomaji] {
				t.Fatalf("expected row ya romaji %q in options %v", yaRomaji, q.Options)
			}
		}
	}

	// 2. Generate Mixed romaji_to_kana -> opsi harus berasal dari script yang sama dengan prompt_script!
	genMixedRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "mixed",
		"quiz_mode":      "multiple_choice",
		"direction":      "romaji_to_kana",
		"question_count": 15,
	}, cookieA)
	if genMixedRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on generate mixed, got %d", genMixedRec.Code)
	}
	var genMixed services.GeneratedQuizResponse
	_ = json.Unmarshal(genMixedRec.Body.Bytes(), &genMixed)

	var allKana []models.KanaCharacter
	db.Find(&allKana)
	charScript := make(map[string]string, len(allKana))
	charByID := make(map[uint]models.KanaCharacter, len(allKana))
	for _, k := range allKana {
		charScript[k.Character] = k.Script
		charByID[k.ID] = k
	}
	for _, q := range genMixed.Questions {
		if len(q.Options) != 4 {
			t.Fatalf("expected 4 options for mixed romaji_to_kana, got %d", len(q.Options))
		}
		for _, opt := range q.Options {
			if charScript[opt] != q.PromptScript {
				t.Fatalf("option %q belongs to script %q, expected %q", opt, charScript[opt], q.PromptScript)
			}
		}
	}

	// 3. Submit quiz typing untuk row_group "sa" (さ, し, す, せ, そ) milik User A
	var saKana []models.KanaCharacter
	db.Where("script = ? AND row_group = ?", "hiragana", "sa").Order("sort_order ASC").Find(&saKana)
	if len(saKana) != 5 {
		t.Fatalf("expected 5 kana in hiragana row sa, got %d", len(saKana))
	}

	// 2 benar (さ="sa", し="si" alias), 2 salah (す="wrong", せ="x"), 1 kosong (そ="")
	submitRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/submit", map[string]any{
		"script_filter":    "hiragana",
		"quiz_mode":        "typing",
		"direction":        "kana_to_romaji",
		"row_groups":       []string{"sa"},
		"duration_seconds": 42,
		"answers": []map[string]any{
			{"question_number": 1, "kana_id": saKana[0].ID, "user_answer": "sa"},
			{"question_number": 2, "kana_id": saKana[1].ID, "user_answer": "si"},
			{"question_number": 3, "kana_id": saKana[2].ID, "user_answer": "ka"},
			{"question_number": 4, "kana_id": saKana[3].ID, "user_answer": "te"},
			{"question_number": 5, "kana_id": saKana[4].ID, "user_answer": "   "},
		},
	}, cookieA)
	if submitRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on submit, got %d: %s", submitRec.Code, submitRec.Body.String())
	}

	var submitResp struct {
		Attempt models.QuizAttempt `json:"attempt"`
	}
	if err := json.Unmarshal(submitRec.Body.Bytes(), &submitResp); err != nil {
		t.Fatalf("gagal decode submit response: %v", err)
	}
	att := submitResp.Attempt
	if att.TotalQuestions != 5 || att.CorrectCount != 2 || att.WrongCount != 2 || att.UnansweredCount != 1 {
		t.Fatalf("unexpected counts: total=%d correct=%d wrong=%d unanswered=%d",
			att.TotalQuestions, att.CorrectCount, att.WrongCount, att.UnansweredCount)
	}
	if att.ScorePercent != 40.0 {
		t.Fatalf("expected score_percent 40.0, got %v", att.ScorePercent)
	}

	// 4. Cek isolasi user & riwayat
	histARec := performJSONRequest(engine, http.MethodGet, "/api/quizzes/history", nil, cookieA)
	if histARec.Code != http.StatusOK {
		t.Fatalf("expected 200 on history A, got %d", histARec.Code)
	}
	var histA struct {
		Total int64 `json:"total"`
	}
	_ = json.Unmarshal(histARec.Body.Bytes(), &histA)
	if histA.Total != 1 {
		t.Fatalf("expected 1 history item for user A, got %d", histA.Total)
	}

	histBRec := performJSONRequest(engine, http.MethodGet, "/api/quizzes/history", nil, cookieB)
	var histB struct {
		Total int64 `json:"total"`
	}
	_ = json.Unmarshal(histBRec.Body.Bytes(), &histB)
	if histB.Total != 0 {
		t.Fatalf("expected 0 history items for user B, got %d", histB.Total)
	}

	// User B akses attempt milik User A -> 404
	forbiddenAttemptRec := performJSONRequest(engine, http.MethodGet, fmt.Sprintf("/api/quizzes/%d", att.ID), nil, cookieB)
	if forbiddenAttemptRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 when user B reads user A's attempt, got %d", forbiddenAttemptRec.Code)
	}

	// User A akses attempt miliknya sendiri -> 200
	ownAttemptRec := performJSONRequest(engine, http.MethodGet, fmt.Sprintf("/api/quizzes/%d", att.ID), nil, cookieA)
	if ownAttemptRec.Code != http.StatusOK {
		t.Fatalf("expected 200 when user A reads own attempt, got %d", ownAttemptRec.Code)
	}

	// 5. Cek statistik overview user A
	statsRec := performJSONRequest(engine, http.MethodGet, "/api/stats/overview", nil, cookieA)
	if statsRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on stats overview, got %d", statsRec.Code)
	}
	var overview services.OverviewStatsResponse
	_ = json.Unmarshal(statsRec.Body.Bytes(), &overview)
	if overview.TotalAttempts != 1 || overview.TotalWeakKanaCount != 3 || overview.HiraganaAccuracy == nil || *overview.HiraganaAccuracy != 40.0 || overview.KatakanaAccuracy != nil {
		t.Fatalf("unexpected overview stats: %+v", overview)
	}

	// 6a. Weakness Drill untuk user A dengan question_count=0 hanya mengembalikan 3 huruf yang salah/kosong (す, せ, そ)
	weakAAllRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "mixed",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"weakness_drill": true,
		"question_count": 0,
	}, cookieA)
	if weakAAllRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on weakness drill A (all), got %d: %s", weakAAllRec.Code, weakAAllRec.Body.String())
	}
	var weakAAll services.GeneratedQuizResponse
	_ = json.Unmarshal(weakAAllRec.Body.Bytes(), &weakAAll)
	if weakAAll.TotalQuestions != 3 {
		t.Fatalf("expected 3 weak questions for user A when question_count=0, got %d", weakAAll.TotalQuestions)
	}
	expectedWeakIDs := map[uint]bool{saKana[2].ID: true, saKana[3].ID: true, saKana[4].ID: true}
	for _, q := range weakAAll.Questions {
		if !expectedWeakIDs[q.KanaID] {
			t.Fatalf("unexpected kana %v in weakness drill", charByID[q.KanaID].Character)
		}
	}

	// 6b. Weakness Drill untuk user A dengan question_count=10 mengembalikan 10 soal dari 3 huruf lemah tersebut tanpa pengulangan berurutan
	weakARec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "mixed",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"weakness_drill": true,
		"question_count": 10,
	}, cookieA)
	if weakARec.Code != http.StatusOK {
		t.Fatalf("expected 200 on weakness drill A, got %d: %s", weakARec.Code, weakARec.Body.String())
	}
	var weakA services.GeneratedQuizResponse
	_ = json.Unmarshal(weakARec.Body.Bytes(), &weakA)
	if weakA.TotalQuestions != 10 {
		t.Fatalf("expected 10 weak questions for user A when question_count=10, got %d", weakA.TotalQuestions)
	}
	for i, q := range weakA.Questions {
		if !expectedWeakIDs[q.KanaID] {
			t.Fatalf("unexpected kana %v in weakness drill", charByID[q.KanaID].Character)
		}
		if i > 0 && q.KanaID == weakA.Questions[i-1].KanaID {
			t.Fatalf("consecutive duplicate kana_id %d in weakness drill at question %d", q.KanaID, q.QuestionNumber)
		}
	}

	// Weakness Drill untuk user B yang belum pernah salah -> 400
	weakBRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "mixed",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"weakness_drill": true,
		"question_count": 10,
	}, cookieB)
	if weakBRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on weakness drill for user B without mistakes, got %d", weakBRec.Code)
	}
}

func TestWritingPracticeProgressFlow(t *testing.T) {
	db, engine := setupTestEnv(t)

	// 1. Tanpa autentikasi -> 401
	unauthRec := performJSONRequest(engine, http.MethodPost, "/api/kana/1/writing-practice", map[string]any{"mistakes": 0})
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when unauthenticated, got %d", unauthRec.Code)
	}

	cookieA, _ := registerUserAndGetCookie(t, engine, "writerA", "writera@example.com", "secret123")
	cookieB, _ := registerUserAndGetCookie(t, engine, "writerB", "writerb@example.com", "secret123")

	var firstKana models.KanaCharacter
	if err := db.Order("id ASC").First(&firstKana).Error; err != nil {
		t.Fatalf("gagal query kana pertama: %v", err)
	}

	// 2. Validasi ID & payload
	for _, badPath := range []string{"/api/kana/abc/writing-practice", "/api/kana/0/writing-practice"} {
		badRec := performJSONRequest(engine, http.MethodPost, badPath, map[string]any{"mistakes": 0}, cookieA)
		if badRec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for %s, got %d: %s", badPath, badRec.Code, badRec.Body.String())
		}
	}

	notFoundRec := performJSONRequest(engine, http.MethodPost, "/api/kana/99999/writing-practice", map[string]any{"mistakes": 0}, cookieA)
	if notFoundRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for nonexistent kana, got %d: %s", notFoundRec.Code, notFoundRec.Body.String())
	}

	negMistakesRec := performJSONRequest(engine, http.MethodPost, fmt.Sprintf("/api/kana/%d/writing-practice", firstKana.ID), map[string]any{"mistakes": -1}, cookieA)
	if negMistakesRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for negative mistakes, got %d: %s", negMistakesRec.Code, negMistakesRec.Body.String())
	}

	// 3. Latihan pertama tanpa kesalahan -> completed_count=1, perfect_count=1, total_mistakes=0
	practice1Rec := performJSONRequest(engine, http.MethodPost, fmt.Sprintf("/api/kana/%d/writing-practice", firstKana.ID), map[string]any{"mistakes": 0}, cookieA)
	if practice1Rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on first writing practice, got %d: %s", practice1Rec.Code, practice1Rec.Body.String())
	}
	var practiceResp1 struct {
		WritingProgress services.WritingProgressDTO `json:"writing_progress"`
	}
	if err := json.Unmarshal(practice1Rec.Body.Bytes(), &practiceResp1); err != nil {
		t.Fatalf("gagal parse response writing practice 1: %v", err)
	}
	if practiceResp1.WritingProgress.KanaID != firstKana.ID ||
		practiceResp1.WritingProgress.CompletedCount != 1 ||
		practiceResp1.WritingProgress.PerfectCount != 1 ||
		practiceResp1.WritingProgress.TotalMistakes != 0 {
		t.Fatalf("unexpected progress after first practice: %+v", practiceResp1.WritingProgress)
	}

	// 4. Latihan kedua dengan 2 kesalahan -> completed_count=2, perfect_count=1, total_mistakes=2
	practice2Rec := performJSONRequest(engine, http.MethodPost, fmt.Sprintf("/api/kana/%d/writing-practice", firstKana.ID), map[string]any{"mistakes": 2}, cookieA)
	if practice2Rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on second writing practice, got %d: %s", practice2Rec.Code, practice2Rec.Body.String())
	}
	var practiceResp2 struct {
		WritingProgress services.WritingProgressDTO `json:"writing_progress"`
	}
	if err := json.Unmarshal(practice2Rec.Body.Bytes(), &practiceResp2); err != nil {
		t.Fatalf("gagal parse response writing practice 2: %v", err)
	}
	if practiceResp2.WritingProgress.CompletedCount != 2 ||
		practiceResp2.WritingProgress.PerfectCount != 1 ||
		practiceResp2.WritingProgress.TotalMistakes != 2 {
		t.Fatalf("unexpected progress after second practice: %+v", practiceResp2.WritingProgress)
	}

	// 5. GET /api/kana mengembalikan writing_progress untuk user A pada kana pertama dan null untuk lainnya
	listARec := performJSONRequest(engine, http.MethodGet, "/api/kana", nil, cookieA)
	if listARec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /api/kana for user A, got %d", listARec.Code)
	}
	var listAResp struct {
		Items []struct {
			ID              uint                         `json:"id"`
			WritingProgress *services.WritingProgressDTO `json:"writing_progress"`
		} `json:"items"`
	}
	if err := json.Unmarshal(listARec.Body.Bytes(), &listAResp); err != nil {
		t.Fatalf("gagal parse GET /api/kana user A: %v", err)
	}
	for _, item := range listAResp.Items {
		if item.ID == firstKana.ID {
			if item.WritingProgress == nil || item.WritingProgress.CompletedCount != 2 || item.WritingProgress.PerfectCount != 1 || item.WritingProgress.TotalMistakes != 2 {
				t.Fatalf("expected populated writing_progress for kana %d, got %+v", firstKana.ID, item.WritingProgress)
			}
		} else if item.WritingProgress != nil {
			t.Fatalf("expected nil writing_progress for unpracticed kana %d, got %+v", item.ID, item.WritingProgress)
		}
	}

	// 6. Isolasi user: user B melihat writing_progress null untuk kana pertama
	listBRec := performJSONRequest(engine, http.MethodGet, "/api/kana", nil, cookieB)
	if listBRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /api/kana for user B, got %d", listBRec.Code)
	}
	var listBResp struct {
		Items []struct {
			ID              uint                         `json:"id"`
			WritingProgress *services.WritingProgressDTO `json:"writing_progress"`
		} `json:"items"`
	}
	if err := json.Unmarshal(listBRec.Body.Bytes(), &listBResp); err != nil {
		t.Fatalf("gagal parse GET /api/kana user B: %v", err)
	}
	for _, item := range listBResp.Items {
		if item.WritingProgress != nil {
			t.Fatalf("expected nil writing_progress for user B on kana %d, got %+v", item.ID, item.WritingProgress)
		}
	}
}

func TestQuizRowFilterCountAndDistractors(t *testing.T) {
	db, engine := setupTestEnv(t)
	cookie, _ := registerUserAndGetCookie(t, engine, "row_tester", "rowtester@example.com", "password123")

	var rowAKana []models.KanaCharacter
	if err := db.Where("script = ? AND row_group = ?", "hiragana", "a").Order("sort_order ASC").Find(&rowAKana).Error; err != nil {
		t.Fatalf("gagal query hiragana row a: %v", err)
	}
	if len(rowAKana) != 5 {
		t.Fatalf("expected 5 kana in hiragana row a, got %d", len(rowAKana))
	}

	rowARomaji := map[string]bool{"a": true, "i": true, "u": true, "e": true, "o": true}
	rowAChars := map[string]bool{"あ": true, "い": true, "う": true, "え": true, "お": true}
	rowAByID := make(map[uint]models.KanaCharacter, len(rowAKana))
	for _, k := range rowAKana {
		rowAByID[k.ID] = k
	}

	// 1. Pilih baris A dengan jumlah soal 10, 20, 30 (Kana -> Romaji) dan 10 (Romaji -> Kana).
	rowACases := []struct {
		direction string
		count     int
		allowed   map[string]bool
	}{
		{direction: "kana_to_romaji", count: 10, allowed: rowARomaji},
		{direction: "kana_to_romaji", count: 20, allowed: rowARomaji},
		{direction: "kana_to_romaji", count: 30, allowed: rowARomaji},
		{direction: "romaji_to_kana", count: 10, allowed: rowAChars},
	}

	for _, tc := range rowACases {
		t.Run(fmt.Sprintf("%s_%d", tc.direction, tc.count), func(t *testing.T) {
			rec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
				"script_filter":  "hiragana",
				"quiz_mode":      "multiple_choice",
				"direction":      tc.direction,
				"row_groups":     []string{"a"},
				"question_count": tc.count,
			}, cookie)
			if rec.Code != http.StatusOK {
				t.Fatalf("expected 200 on generate row a (%s, %d), got %d: %s", tc.direction, tc.count, rec.Code, rec.Body.String())
			}

			var gen services.GeneratedQuizResponse
			if err := json.Unmarshal(rec.Body.Bytes(), &gen); err != nil {
				t.Fatalf("gagal decode generate row a: %v", err)
			}
			if gen.TotalQuestions != tc.count || len(gen.Questions) != tc.count {
				t.Fatalf("expected %d questions, got total=%d len=%d", tc.count, gen.TotalQuestions, len(gen.Questions))
			}

			freq := make(map[uint]int, len(rowAKana))
			for i, q := range gen.Questions {
				if q.RowGroup != "a" || q.PromptScript != "hiragana" {
					t.Fatalf("unexpected question metadata: %+v", q)
				}
				if i > 0 && q.KanaID == gen.Questions[i-1].KanaID {
					t.Fatalf("consecutive duplicate kana_id %d at question %d", q.KanaID, q.QuestionNumber)
				}
				freq[q.KanaID]++

				if len(q.Options) != 4 {
					t.Fatalf("expected 4 options, got %d", len(q.Options))
				}
				seenOpt := make(map[string]bool, 4)
				for _, opt := range q.Options {
					if seenOpt[opt] {
						t.Fatalf("duplicate option %q in question %d", opt, q.QuestionNumber)
					}
					seenOpt[opt] = true
					if !tc.allowed[opt] {
						t.Fatalf("unexpected distractor %q outside row a for direction %s", opt, tc.direction)
					}
				}
			}

			expectedPerChar := tc.count / len(rowAKana)
			for _, k := range rowAKana {
				if freq[k.ID] != expectedPerChar {
					t.Fatalf("expected kana %s (%d) to appear %d times, got %d", k.Character, k.ID, expectedPerChar, freq[k.ID])
				}
			}
		})
	}

	// 2. Multi-row ("a" dan "ka"): seluruh opsi jawaban tetap berasal dari baris a atau ka.
	allowedAKa := map[string]bool{
		"a": true, "i": true, "u": true, "e": true, "o": true,
		"ka": true, "ki": true, "ku": true, "ke": true, "ko": true,
	}
	multiRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "hiragana",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"row_groups":     []string{"a", "ka"},
		"question_count": 10,
	}, cookie)
	if multiRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on multi-row generate, got %d: %s", multiRec.Code, multiRec.Body.String())
	}
	var multiGen services.GeneratedQuizResponse
	_ = json.Unmarshal(multiRec.Body.Bytes(), &multiGen)
	if multiGen.TotalQuestions != 10 {
		t.Fatalf("expected 10 questions on multi-row, got %d", multiGen.TotalQuestions)
	}
	for _, q := range multiGen.Questions {
		if len(q.Options) != 4 {
			t.Fatalf("expected 4 options on multi-row, got %d", len(q.Options))
		}
		for _, opt := range q.Options {
			if !allowedAKa[opt] {
				t.Fatalf("unexpected distractor %q outside rows a/ka", opt)
			}
		}
	}

	// 3. Baris "wa": を (wo, alt_romaji="o") tidak boleh memiliki opsi pengecoh "o".
	waRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "hiragana",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"row_groups":     []string{"wa"},
		"question_count": 30,
	}, cookie)
	if waRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on row wa generate, got %d: %s", waRec.Code, waRec.Body.String())
	}
	var waGen services.GeneratedQuizResponse
	_ = json.Unmarshal(waRec.Body.Bytes(), &waGen)
	for _, q := range waGen.Questions {
		if q.PromptText == "を" {
			for _, opt := range q.Options {
				if opt == "o" {
					t.Fatalf("option %q must not appear as distractor for を (alt_romaji=o): %v", opt, q.Options)
				}
			}
		}
	}

	// 4. Validasi batas question_count (-1 dan 201) -> 400.
	for _, badCount := range []int{-1, 201} {
		badRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
			"script_filter":  "hiragana",
			"quiz_mode":      "multiple_choice",
			"direction":      "kana_to_romaji",
			"row_groups":     []string{"a"},
			"question_count": badCount,
		}, cookie)
		if badRec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for question_count=%d, got %d: %s", badCount, badRec.Code, badRec.Body.String())
		}
	}

	// 5. Submit ujian 10 soal baris A (dengan kana_id berulang) -> 201 Created & skor akurat.
	gen10Rec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/generate", map[string]any{
		"script_filter":  "hiragana",
		"quiz_mode":      "multiple_choice",
		"direction":      "kana_to_romaji",
		"row_groups":     []string{"a"},
		"question_count": 10,
	}, cookie)
	if gen10Rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on generate 10 row a, got %d", gen10Rec.Code)
	}
	var gen10 services.GeneratedQuizResponse
	_ = json.Unmarshal(gen10Rec.Body.Bytes(), &gen10)

	answersPayload := make([]map[string]any, 0, len(gen10.Questions))
	for i, q := range gen10.Questions {
		userAnswer := rowAByID[q.KanaID].Romaji
		if i >= 8 {
			// Buat 2 jawaban terakhir salah agar skor = 8/10 = 80%.
			userAnswer = "wrong"
		}
		answersPayload = append(answersPayload, map[string]any{
			"question_number": q.QuestionNumber,
			"kana_id":         q.KanaID,
			"options":         q.Options,
			"user_answer":     userAnswer,
		})
	}

	submitRec := performJSONRequest(engine, http.MethodPost, "/api/quizzes/submit", map[string]any{
		"script_filter":    "hiragana",
		"quiz_mode":        "multiple_choice",
		"direction":        "kana_to_romaji",
		"row_groups":       []string{"a"},
		"duration_seconds": 25,
		"answers":          answersPayload,
	}, cookie)
	if submitRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on submit 10 row a questions, got %d: %s", submitRec.Code, submitRec.Body.String())
	}
	var submitResp struct {
		Attempt models.QuizAttempt `json:"attempt"`
	}
	if err := json.Unmarshal(submitRec.Body.Bytes(), &submitResp); err != nil {
		t.Fatalf("gagal decode submit 10 row a response: %v", err)
	}
	if submitResp.Attempt.TotalQuestions != 10 ||
		submitResp.Attempt.CorrectCount != 8 ||
		submitResp.Attempt.WrongCount != 2 ||
		submitResp.Attempt.ScorePercent != 80.0 {
		t.Fatalf("unexpected attempt summary: %+v", submitResp.Attempt)
	}
}

func containsASCIIAlpha(s string) bool {
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') {
			return true
		}
	}
	return false
}

func TestSeedKanjiCompleteness(t *testing.T) {
	db, _ := setupTestEnv(t)

	// Pastikan idempoten saat dipanggil dua kali.
	if err := database.SeedKanji(db); err != nil {
		t.Fatalf("SeedKanji kedua gagal: %v", err)
	}

	var all []models.KanjiCharacter
	if err := db.Preload("Examples").Order("sort_order ASC").Find(&all).Error; err != nil {
		t.Fatalf("gagal query kanji_characters: %v", err)
	}
	if len(all) != 15 {
		t.Fatalf("expected 15 nature kanji N5, got %d", len(all))
	}

	totalExamples := 0
	for _, k := range all {
		if k.Category != "nature" || k.JLPTLevel != "N5" {
			t.Fatalf("unexpected category/level for %s: %s/%s", k.Character, k.Category, k.JLPTLevel)
		}
		if k.StrokeCount <= 0 || k.MeaningID == "" || k.MnemonicID == "" {
			t.Fatalf("incomplete metadata for kanji %s: %+v", k.Character, k)
		}
		if k.QuizKunyomi == "" && k.QuizOnyomi == "" {
			t.Fatalf("kanji %s must have at least one quiz reading", k.Character)
		}
		if len(k.Examples) != 3 {
			t.Fatalf("expected 3 N5 vocab examples for %s, got %d", k.Character, len(k.Examples))
		}
		totalExamples += len(k.Examples)
	}
	if totalExamples != 45 {
		t.Fatalf("expected 45 total vocab examples, got %d", totalExamples)
	}
}

func TestKanjiWritingPracticeProgressFlow(t *testing.T) {
	db, engine := setupTestEnv(t)

	unauthRec := performJSONRequest(engine, http.MethodPost, "/api/kanji/1/writing-practice", map[string]any{"mistakes": 0})
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when unauthenticated, got %d", unauthRec.Code)
	}

	cookieA, _ := registerUserAndGetCookie(t, engine, "kanjiWriterA", "kwa@example.com", "secret123")
	cookieB, _ := registerUserAndGetCookie(t, engine, "kanjiWriterB", "kwb@example.com", "secret123")

	var firstKanji models.KanjiCharacter
	if err := db.Order("id ASC").First(&firstKanji).Error; err != nil {
		t.Fatalf("gagal query kanji pertama: %v", err)
	}

	notFoundRec := performJSONRequest(engine, http.MethodPost, "/api/kanji/99999/writing-practice", map[string]any{"mistakes": 0}, cookieA)
	if notFoundRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for nonexistent kanji, got %d", notFoundRec.Code)
	}

	p1Rec := performJSONRequest(engine, http.MethodPost, fmt.Sprintf("/api/kanji/%d/writing-practice", firstKanji.ID), map[string]any{"mistakes": 0}, cookieA)
	if p1Rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on first kanji writing practice, got %d: %s", p1Rec.Code, p1Rec.Body.String())
	}

	p2Rec := performJSONRequest(engine, http.MethodPost, fmt.Sprintf("/api/kanji/%d/writing-practice", firstKanji.ID), map[string]any{"mistakes": 3}, cookieA)
	if p2Rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on second kanji writing practice, got %d", p2Rec.Code)
	}

	listARec := performJSONRequest(engine, http.MethodGet, "/api/kanji?category=nature", nil, cookieA)
	if listARec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /api/kanji, got %d", listARec.Code)
	}
	var listAResp struct {
		Items []struct {
			ID              uint                              `json:"id"`
			WritingProgress *services.KanjiWritingProgressDTO `json:"writing_progress"`
		} `json:"items"`
		Categories []services.KanjiCategorySummary `json:"categories"`
	}
	if err := json.Unmarshal(listARec.Body.Bytes(), &listAResp); err != nil {
		t.Fatalf("gagal parse GET /api/kanji: %v", err)
	}
	if len(listAResp.Items) != 15 || len(listAResp.Categories) != 1 || listAResp.Categories[0].ID != "nature" {
		t.Fatalf("unexpected kanji list response: items=%d categories=%+v", len(listAResp.Items), listAResp.Categories)
	}
	for _, item := range listAResp.Items {
		if item.ID == firstKanji.ID {
			if item.WritingProgress == nil || item.WritingProgress.CompletedCount != 2 || item.WritingProgress.PerfectCount != 1 || item.WritingProgress.TotalMistakes != 3 {
				t.Fatalf("unexpected writing progress for kanji %d: %+v", firstKanji.ID, item.WritingProgress)
			}
		} else if item.WritingProgress != nil {
			t.Fatalf("expected nil writing progress for unpracticed kanji %d", item.ID)
		}
	}

	listBRec := performJSONRequest(engine, http.MethodGet, "/api/kanji", nil, cookieB)
	var listBResp struct {
		Items []struct {
			WritingProgress *services.KanjiWritingProgressDTO `json:"writing_progress"`
		} `json:"items"`
	}
	_ = json.Unmarshal(listBRec.Body.Bytes(), &listBResp)
	for _, item := range listBResp.Items {
		if item.WritingProgress != nil {
			t.Fatalf("expected nil kanji writing progress for isolated user B")
		}
	}
}

func TestKanjiQuizFullLifecycleAndWeaknessDrill(t *testing.T) {
	db, engine := setupTestEnv(t)

	cookieA, _ := registerUserAndGetCookie(t, engine, "kanji_a", "kanjia@example.com", "password123")
	cookieB, _ := registerUserAndGetCookie(t, engine, "kanji_b", "kanjib@example.com", "password123")

	var allKanji []models.KanjiCharacter
	if err := db.Preload("Examples").Order("sort_order ASC").Find(&allKanji).Error; err != nil {
		t.Fatalf("gagal query kanji: %v", err)
	}
	kanjiByID := make(map[uint]models.KanjiCharacter, len(allKanji))
	exampleByID := make(map[uint]models.KanjiVocabExample)
	for _, k := range allKanji {
		kanjiByID[k.ID] = k
		for _, ex := range k.Examples {
			exampleByID[ex.ID] = ex
		}
	}

	// 1. Validasi semua tipe soal Kanji N5 (4 opsi unik, tanpa Romaji pada bacaan).
	qTypes := []string{"kanji_to_meaning", "meaning_to_kanji", "kanji_to_reading", "vocab_reading", "mixed"}
	for _, qt := range qTypes {
		t.Run("generate_"+qt, func(t *testing.T) {
			rec := performJSONRequest(engine, http.MethodPost, "/api/kanji/quizzes/generate", map[string]any{
				"category":       "nature",
				"question_type":  qt,
				"question_count": 15,
			}, cookieA)
			if rec.Code != http.StatusOK {
				t.Fatalf("expected 200 on generate %s, got %d: %s", qt, rec.Code, rec.Body.String())
			}
			var gen services.GeneratedKanjiQuizResponse
			if err := json.Unmarshal(rec.Body.Bytes(), &gen); err != nil {
				t.Fatalf("gagal decode generate %s: %v", qt, err)
			}
			if gen.TotalQuestions != 15 || len(gen.Questions) != 15 {
				t.Fatalf("expected 15 questions for %s, got %d", qt, gen.TotalQuestions)
			}
			for _, q := range gen.Questions {
				if len(q.Options) != 4 {
					t.Fatalf("expected 4 options for %s q#%d, got %d", qt, q.QuestionNumber, len(q.Options))
				}
				seen := make(map[string]bool, 4)
				for _, opt := range q.Options {
					if seen[opt] {
						t.Fatalf("duplicate option %q in %s q#%d", opt, qt, q.QuestionNumber)
					}
					seen[opt] = true
					if (q.QuestionType == "kanji_to_reading" || q.QuestionType == "vocab_reading") && containsASCIIAlpha(opt) {
						t.Fatalf("option %q for %s must be pure Kana without Romaji", opt, q.QuestionType)
					}
				}
			}
		})
	}

	// 2. Invalid countdown limit -> 400
	badTimerRec := performJSONRequest(engine, http.MethodPost, "/api/kanji/quizzes/generate", map[string]any{
		"category":           "nature",
		"question_type":      "mixed",
		"question_count":     10,
		"timer_mode":         "countdown",
		"time_limit_seconds": 0,
	}, cookieA)
	if badTimerRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for countdown with 0s limit, got %d", badTimerRec.Code)
	}

	// 3. Generate mixed 10 soal dengan mode countdown 300 detik dan submit dengan 8 benar (80% -> Lulus N5)
	genMixRec := performJSONRequest(engine, http.MethodPost, "/api/kanji/quizzes/generate", map[string]any{
		"category":           "nature",
		"question_type":      "mixed",
		"question_count":     10,
		"timer_mode":         "countdown",
		"time_limit_seconds": 300,
	}, cookieA)
	if genMixRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on mixed countdown generate, got %d: %s", genMixRec.Code, genMixRec.Body.String())
	}
	var genMix services.GeneratedKanjiQuizResponse
	_ = json.Unmarshal(genMixRec.Body.Bytes(), &genMix)
	if genMix.TimerMode != "countdown" || genMix.TimeLimitSeconds != 300 {
		t.Fatalf("unexpected timer config on generate response: %+v", genMix)
	}

	answersPayload := make([]map[string]any, 0, len(genMix.Questions))
	weakExpectedIDs := make(map[uint]bool)
	for i, q := range genMix.Questions {
		k := kanjiByID[q.KanjiID]
		var correctAns string
		switch q.QuestionType {
		case "kanji_to_meaning":
			correctAns = k.MeaningID
		case "meaning_to_kanji":
			correctAns = k.Character
		case "kanji_to_reading":
			if q.ReadingType == "onyomi" {
				correctAns = k.QuizOnyomi
			} else {
				correctAns = k.QuizKunyomi
			}
		case "vocab_reading":
			if q.VocabExampleID != nil {
				correctAns = exampleByID[*q.VocabExampleID].ReadingKana
			}
		}

		userAns := correctAns
		if i >= 8 {
			// 2 soal terakhir dibuat salah/kosong agar skor 80% dan tercatat sebagai kanji lemah
			weakExpectedIDs[q.KanjiID] = true
			if i == 8 {
				userAns = "jawaban_salah"
			} else {
				userAns = ""
			}
		}

		answersPayload = append(answersPayload, map[string]any{
			"question_number":  q.QuestionNumber,
			"kanji_id":         q.KanjiID,
			"vocab_example_id": q.VocabExampleID,
			"question_type":    q.QuestionType,
			"reading_type":     q.ReadingType,
			"options":          q.Options,
			"user_answer":      userAns,
		})
	}

	submitRec := performJSONRequest(engine, http.MethodPost, "/api/kanji/quizzes/submit", map[string]any{
		"category":           "nature",
		"question_type":      "mixed",
		"timer_mode":         "countdown",
		"time_limit_seconds": 300,
		"duration_seconds":   120,
		"answers":            answersPayload,
	}, cookieA)
	if submitRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on kanji submit, got %d: %s", submitRec.Code, submitRec.Body.String())
	}

	var submitResp struct {
		Attempt models.QuizAttempt `json:"attempt"`
	}
	if err := json.Unmarshal(submitRec.Body.Bytes(), &submitResp); err != nil {
		t.Fatalf("gagal decode kanji submit response: %v", err)
	}
	att := submitResp.Attempt
	if att.Subject != "kanji" || att.ScriptFilter != "kanji" || !att.PassedN5 || att.ScorePercent != 80.0 || att.TimerMode != "countdown" || att.TimeLimitSeconds != 300 {
		t.Fatalf("unexpected kanji attempt summary: %+v", att)
	}
	if len(att.KanjiAnswers) != 10 {
		t.Fatalf("expected 10 graded kanji answers, got %d", len(att.KanjiAnswers))
	}

	// 4. Cek history filter kanji & isolasi user B
	histRec := performJSONRequest(engine, http.MethodGet, "/api/quizzes/history?script_filter=kanji", nil, cookieA)
	if histRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on kanji history, got %d", histRec.Code)
	}
	var histResp struct {
		Total int64                `json:"total"`
		Items []models.QuizAttempt `json:"items"`
	}
	_ = json.Unmarshal(histRec.Body.Bytes(), &histResp)
	if histResp.Total != 1 || histResp.Items[0].Subject != "kanji" {
		t.Fatalf("unexpected kanji history response: %+v", histResp)
	}

	forbiddenRec := performJSONRequest(engine, http.MethodGet, fmt.Sprintf("/api/quizzes/%d", att.ID), nil, cookieB)
	if forbiddenRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for user B reading user A kanji attempt, got %d", forbiddenRec.Code)
	}

	ownRec := performJSONRequest(engine, http.MethodGet, fmt.Sprintf("/api/quizzes/%d", att.ID), nil, cookieA)
	if ownRec.Code != http.StatusOK {
		t.Fatalf("expected 200 for user A reading own kanji attempt, got %d", ownRec.Code)
	}
	var ownDetail struct {
		Attempt models.QuizAttempt `json:"attempt"`
	}
	_ = json.Unmarshal(ownRec.Body.Bytes(), &ownDetail)
	if len(ownDetail.Attempt.KanjiAnswers) != 10 || ownDetail.Attempt.KanjiAnswers[0].Kanji.Character == "" {
		t.Fatalf("expected preloaded KanjiAnswers.Kanji on GetAttempt")
	}

	// 5. Cek overview stats & N5 readiness pillars
	statsRec := performJSONRequest(engine, http.MethodGet, "/api/stats/overview", nil, cookieA)
	if statsRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on stats overview, got %d", statsRec.Code)
	}
	var overview services.OverviewStatsResponse
	if err := json.Unmarshal(statsRec.Body.Bytes(), &overview); err != nil {
		t.Fatalf("gagal decode overview stats: %v", err)
	}
	if overview.KanjiAccuracy == nil || *overview.KanjiAccuracy != 80.0 || overview.TotalWeakKanjiCount != len(weakExpectedIDs) {
		t.Fatalf("unexpected kanji overview stats: acc=%v weak=%d", overview.KanjiAccuracy, overview.TotalWeakKanjiCount)
	}
	if len(overview.N5Readiness.Pillars) != 3 || overview.N5Readiness.TotalActiveItems != 107 {
		t.Fatalf("unexpected N5 readiness summary: %+v", overview.N5Readiness)
	}

	// 6. Weakness drill Kanji untuk User A -> sukses, untuk User B -> 400
	weakARec := performJSONRequest(engine, http.MethodPost, "/api/kanji/quizzes/generate", map[string]any{
		"category":       "nature",
		"question_type":  "kanji_to_meaning",
		"weakness_drill": true,
		"question_count": 0,
	}, cookieA)
	if weakARec.Code != http.StatusOK {
		t.Fatalf("expected 200 on kanji weakness drill user A, got %d: %s", weakARec.Code, weakARec.Body.String())
	}
	var weakAGen services.GeneratedKanjiQuizResponse
	_ = json.Unmarshal(weakARec.Body.Bytes(), &weakAGen)
	if weakAGen.TotalQuestions != len(weakExpectedIDs) {
		t.Fatalf("expected %d weak kanji questions, got %d", len(weakExpectedIDs), weakAGen.TotalQuestions)
	}
	for _, q := range weakAGen.Questions {
		if !weakExpectedIDs[q.KanjiID] {
			t.Fatalf("unexpected kanji_id %d in weakness drill", q.KanjiID)
		}
	}

	weakBRec := performJSONRequest(engine, http.MethodPost, "/api/kanji/quizzes/generate", map[string]any{
		"category":       "nature",
		"question_type":  "mixed",
		"weakness_drill": true,
		"question_count": 10,
	}, cookieB)
	if weakBRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on kanji weakness drill for user B without mistakes, got %d", weakBRec.Code)
	}
}
