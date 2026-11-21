package middleware

import (
	"net/http"
	"strings"

	"hiragana-katakana-test/server/internal/services"

	"github.com/gin-gonic/gin"
)

const TokenCookieName = "kana_token"

// AuthRequired verifies JWT authentication from HttpOnly cookie or Bearer header.
func AuthRequired(jwtSecret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenStr, err := c.Cookie(TokenCookieName)
		if err != nil || strings.TrimSpace(tokenStr) == "" {
			authHeader := c.GetHeader("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				tokenStr = strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
			}
		}

		if tokenStr == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Silakan login terlebih dahulu",
			})
			return
		}

		claims, err := services.ParseToken(tokenStr, jwtSecret)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Sesi tidak valid atau telah berakhir, silakan login ulang",
			})
			return
		}

		c.Set("userID", claims.UserID)
		c.Next()
	}
}

// GetUserID retrieves the authenticated user's ID from the Gin context.
func GetUserID(c *gin.Context) (uint, bool) {
	val, exists := c.Get("userID")
	if !exists {
		return 0, false
	}
	id, ok := val.(uint)
	return id, ok
}
