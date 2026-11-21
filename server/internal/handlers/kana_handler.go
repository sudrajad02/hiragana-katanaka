package handlers

import (
	"errors"
	"io"
	"net/http"
	"strconv"

	"hiragana-katakana-test/server/internal/middleware"
	"hiragana-katakana-test/server/internal/models"
	"hiragana-katakana-test/server/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type KanaHandler struct {
	db *gorm.DB
}

func NewKanaHandler(db *gorm.DB) *KanaHandler {
	return &KanaHandler{db: db}
}

type KanaWithStat struct {
	models.KanaCharacter
	Stats           *services.KanaStat           `json:"stats"`
	WritingProgress *services.WritingProgressDTO `json:"writing_progress"`
}

func (h *KanaHandler) ListKana(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	script := c.Query("script")
	query := h.db.Order("script ASC, sort_order ASC")
	if script == "hiragana" || script == "katakana" {
		query = query.Where("script = ?", script)
	}

	var kanaList []models.KanaCharacter
	if err := query.Find(&kanaList).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar huruf kana"})
		return
	}

	statsMap, err := services.GetUserKanaStats(h.db, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat statistik huruf"})
		return
	}

	writingMap, err := services.GetUserWritingProgressMap(h.db, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat progres latihan menulis"})
		return
	}

	items := make([]KanaWithStat, 0, len(kanaList))
	for _, k := range kanaList {
		var statPtr *services.KanaStat
		if st, exists := statsMap[k.ID]; exists {
			stCopy := st
			statPtr = &stCopy
		}
		var writingPtr *services.WritingProgressDTO
		if wp, exists := writingMap[k.ID]; exists {
			wpCopy := wp
			writingPtr = &wpCopy
		}
		items = append(items, KanaWithStat{
			KanaCharacter:   k,
			Stats:           statPtr,
			WritingProgress: writingPtr,
		})
	}

	c.JSON(http.StatusOK, gin.H{"items": items})
}

type recordWritingPracticeRequest struct {
	Mistakes int `json:"mistakes"`
}

func (h *KanaHandler) RecordWritingPractice(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	kanaID64, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || kanaID64 == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID huruf kana tidak valid"})
		return
	}

	var req recordWritingPracticeRequest
	if err := c.ShouldBindJSON(&req); err != nil && !errors.Is(err, io.EOF) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data latihan menulis tidak valid"})
		return
	}

	progress, err := services.RecordWritingPractice(h.db, userID, uint(kanaID64), req.Mistakes)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrKanaNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, services.ErrInvalidInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": "Jumlah kesalahan tidak valid"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan progres latihan menulis"})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{"writing_progress": progress})
}
