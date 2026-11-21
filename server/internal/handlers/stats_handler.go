package handlers

import (
	"net/http"

	"hiragana-katakana-test/server/internal/middleware"
	"hiragana-katakana-test/server/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type StatsHandler struct {
	db *gorm.DB
}

func NewStatsHandler(db *gorm.DB) *StatsHandler {
	return &StatsHandler{db: db}
}

func (h *StatsHandler) Overview(c *gin.Context) {
	userID, ok := middleware.GetUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Silakan login terlebih dahulu"})
		return
	}

	overview, err := services.GetOverviewStats(h.db, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat ringkasan statistik"})
		return
	}

	c.JSON(http.StatusOK, overview)
}
