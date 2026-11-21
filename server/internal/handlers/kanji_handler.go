package handlers

import (
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"

	"hiragana-katakana-test/server/internal/middleware"
	"hiragana-katakana-test/server/internal/models"
	"hiragana-katakana-test/server/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type KanjiHandler struct {
	db *gorm.DB
}

func NewKanjiHandler(db *gorm.DB) *KanjiHandler {
	return &KanjiHandler{db: db}
}

type KanjiWithStat struct {
	models.KanjiCharacter
	Stats           *services.KanjiStat               `json:"stats"`
	WritingProgress *services.KanjiWritingProgressDTO `json:"writing_progress"`
}

func (h *KanjiHandler) ListKanji(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	level := strings.ToUpper(strings.TrimSpace(c.Query("level")))
	category := strings.ToLower(strings.TrimSpace(c.Query("category")))

	query := h.db.Preload("Examples", func(tx *gorm.DB) *gorm.DB {
		return tx.Order("sort_order ASC, id ASC")
	}).Order("sort_order ASC, id ASC")

	if level != "" && level != "ALL" {
		query = query.Where("jlpt_level = ?", level)
	}

	var allKanji []models.KanjiCharacter
	if err := query.Find(&allKanji).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar kanji N5"})
		return
	}

	categories := services.BuildKanjiCategorySummaries(allKanji)

	statsMap, err := services.GetUserKanjiStats(h.db, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat statistik kanji"})
		return
	}

	writingMap, err := services.GetUserKanjiWritingProgressMap(h.db, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat progres menulis kanji"})
		return
	}

	items := make([]KanjiWithStat, 0, len(allKanji))
	for _, kj := range allKanji {
		if category != "" && category != "all" && kj.Category != category {
			continue
		}
		var statPtr *services.KanjiStat
		if st, exists := statsMap[kj.ID]; exists {
			stCopy := st
			statPtr = &stCopy
		}
		var writingPtr *services.KanjiWritingProgressDTO
		if wp, exists := writingMap[kj.ID]; exists {
			wpCopy := wp
			writingPtr = &wpCopy
		}
		items = append(items, KanjiWithStat{
			KanjiCharacter:  kj,
			Stats:           statPtr,
			WritingProgress: writingPtr,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"items":      items,
		"categories": categories,
	})
}

func (h *KanjiHandler) RecordWritingPractice(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	kanjiID64, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || kanjiID64 == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID karakter kanji tidak valid"})
		return
	}

	var req recordWritingPracticeRequest
	if err := c.ShouldBindJSON(&req); err != nil && !errors.Is(err, io.EOF) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data latihan menulis tidak valid"})
		return
	}

	progress, err := services.RecordKanjiWritingPractice(h.db, userID, uint(kanjiID64), req.Mistakes)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrKanjiNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, services.ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Jumlah kesalahan tidak valid"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan progres latihan menulis kanji"})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{"writing_progress": progress})
}

func (h *KanjiHandler) GenerateQuiz(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	var req services.GenerateKanjiQuizRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format permintaan ujian kanji tidak valid"})
		return
	}

	res, err := services.GenerateKanjiQuiz(h.db, userID, req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrNoWeakKanji),
			errors.Is(err, services.ErrNoMatchingKanji),
			errors.Is(err, services.ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": capitalizeFirst(err.Error())})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat paket soal ujian kanji"})
		}
		return
	}

	c.JSON(http.StatusOK, res)
}

func (h *KanjiHandler) SubmitQuiz(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	var req services.SubmitKanjiQuizRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format pengumpulan ujian kanji tidak valid"})
		return
	}

	attempt, err := services.SubmitKanjiQuiz(h.db, userID, req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": capitalizeFirst(err.Error())})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"attempt": attempt})
}
