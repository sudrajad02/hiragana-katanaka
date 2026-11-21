package handlers

import (
	"errors"
	"math"
	"net/http"
	"strconv"

	"hiragana-katakana-test/server/internal/middleware"
	"hiragana-katakana-test/server/internal/models"
	"hiragana-katakana-test/server/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type QuizHandler struct {
	db *gorm.DB
}

func NewQuizHandler(db *gorm.DB) *QuizHandler {
	return &QuizHandler{db: db}
}

func (h *QuizHandler) Generate(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	var req services.GenerateQuizRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format permintaan ujian tidak valid"})
		return
	}

	res, err := services.GenerateQuiz(h.db, userID, req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrNoWeakKana),
			errors.Is(err, services.ErrNoMatchingKana),
			errors.Is(err, services.ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": capitalizeFirst(err.Error())})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat paket soal ujian"})
		}
		return
	}

	c.JSON(http.StatusOK, res)
}

func (h *QuizHandler) Submit(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	var req services.SubmitQuizRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format pengumpulan ujian tidak valid"})
		return
	}

	attempt, err := services.SubmitQuiz(h.db, userID, req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": capitalizeFirst(err.Error())})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"attempt": attempt})
}

func (h *QuizHandler) History(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	if limit < 1 {
		limit = 10
	}
	if limit > 50 {
		limit = 50
	}

	scriptFilter := c.Query("script_filter")
	quizMode := c.Query("quiz_mode")
	subject := c.Query("subject")

	query := h.db.Model(&models.QuizAttempt{}).Where("user_id = ?", userID)
	if subject == "kana" || subject == "kanji" {
		query = query.Where("subject = ?", subject)
	}
	if scriptFilter == "hiragana" || scriptFilter == "katakana" || scriptFilter == "mixed" || scriptFilter == "kanji" {
		query = query.Where("script_filter = ?", scriptFilter)
	}
	if quizMode == "multiple_choice" || quizMode == "typing" {
		query = query.Where("quiz_mode = ?", quizMode)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghitung riwayat ujian"})
		return
	}

	var attempts []models.QuizAttempt
	offset := (page - 1) * limit
	if err := query.Order("created_at DESC, id DESC").Limit(limit).Offset(offset).Find(&attempts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat riwayat ujian"})
		return
	}

	if attempts == nil {
		attempts = []models.QuizAttempt{}
	}

	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	if totalPages == 0 {
		totalPages = 1
	}

	c.JSON(http.StatusOK, gin.H{
		"items":       attempts,
		"total":       total,
		"page":        page,
		"limit":       limit,
		"total_pages": totalPages,
	})
}

func (h *QuizHandler) GetAttempt(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	attemptID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID riwayat ujian tidak valid"})
		return
	}

	var attempt models.QuizAttempt
	err = h.db.
		Where("id = ? AND user_id = ?", attemptID, userID).
		Preload("Answers", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("question_number ASC")
		}).
		Preload("Answers.Kana").
		Preload("KanjiAnswers", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("question_number ASC")
		}).
		Preload("KanjiAnswers.Kanji").
		Preload("KanjiAnswers.Kanji.Examples", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("sort_order ASC, id ASC")
		}).
		First(&attempt).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Riwayat ujian tidak ditemukan"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat detail ujian"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"attempt": attempt})
}

func capitalizeFirst(s string) string {
	if s == "" {
		return s
	}
	if s[0] >= 'a' && s[0] <= 'z' {
		return string(s[0]-32) + s[1:]
	}
	return s
}
