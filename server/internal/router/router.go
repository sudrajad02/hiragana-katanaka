package router

import (
	"net/http"

	"hiragana-katakana-test/server/internal/config"
	"hiragana-katakana-test/server/internal/handlers"
	"hiragana-katakana-test/server/internal/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// New configures and returns the Gin HTTP engine with all API routes.
func New(db *gorm.DB, cfg *config.Config) *gin.Engine {
	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{cfg.CORSOrigin},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	authHandler := handlers.NewAuthHandler(db, cfg.JWTSecret, cfg.CookieSecure)
	kanaHandler := handlers.NewKanaHandler(db)
	kanjiHandler := handlers.NewKanjiHandler(db)
	quizHandler := handlers.NewQuizHandler(db)
	statsHandler := handlers.NewStatsHandler(db)

	api := r.Group("/api")
	{
		api.GET("/health", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{"status": "ok"})
		})

		auth := api.Group("/auth")
		{
			auth.POST("/register", authHandler.Register)
			auth.POST("/login", authHandler.Login)
			auth.POST("/logout", authHandler.Logout)
		}

		protected := api.Group("")
		protected.Use(middleware.AuthRequired(cfg.JWTSecret))
		{
			protected.GET("/auth/me", authHandler.Me)
			protected.GET("/kana", kanaHandler.ListKana)
			protected.POST("/kana/:id/writing-practice", kanaHandler.RecordWritingPractice)

			protected.GET("/kanji", kanjiHandler.ListKanji)
			protected.POST("/kanji/:id/writing-practice", kanjiHandler.RecordWritingPractice)
			protected.POST("/kanji/quizzes/generate", kanjiHandler.GenerateQuiz)
			protected.POST("/kanji/quizzes/submit", kanjiHandler.SubmitQuiz)

			protected.POST("/quizzes/generate", quizHandler.Generate)
			protected.POST("/quizzes/submit", quizHandler.Submit)
			protected.GET("/quizzes/history", quizHandler.History)
			protected.GET("/quizzes/:id", quizHandler.GetAttempt)

			protected.GET("/stats/overview", statsHandler.Overview)
		}
	}

	return r
}
