package database

import (
	"hiragana-katakana-test/server/internal/models"

	"gorm.io/gorm"
)

type kanaSpec struct {
	Hiragana  string
	Katakana  string
	Romaji    string
	AltRomaji string
	RowGroup  string
	GridRow   int
	GridCol   int
}

var gojuonSpecs = []kanaSpec{
	// Baris a (row 0)
	{Hiragana: "あ", Katakana: "ア", Romaji: "a", RowGroup: "a", GridRow: 0, GridCol: 0},
	{Hiragana: "い", Katakana: "イ", Romaji: "i", RowGroup: "a", GridRow: 0, GridCol: 1},
	{Hiragana: "う", Katakana: "ウ", Romaji: "u", RowGroup: "a", GridRow: 0, GridCol: 2},
	{Hiragana: "え", Katakana: "エ", Romaji: "e", RowGroup: "a", GridRow: 0, GridCol: 3},
	{Hiragana: "お", Katakana: "オ", Romaji: "o", RowGroup: "a", GridRow: 0, GridCol: 4},

	// Baris ka (row 1)
	{Hiragana: "か", Katakana: "カ", Romaji: "ka", RowGroup: "ka", GridRow: 1, GridCol: 0},
	{Hiragana: "き", Katakana: "キ", Romaji: "ki", RowGroup: "ka", GridRow: 1, GridCol: 1},
	{Hiragana: "く", Katakana: "ク", Romaji: "ku", RowGroup: "ka", GridRow: 1, GridCol: 2},
	{Hiragana: "け", Katakana: "ケ", Romaji: "ke", RowGroup: "ka", GridRow: 1, GridCol: 3},
	{Hiragana: "こ", Katakana: "コ", Romaji: "ko", RowGroup: "ka", GridRow: 1, GridCol: 4},

	// Baris sa (row 2)
	{Hiragana: "さ", Katakana: "サ", Romaji: "sa", RowGroup: "sa", GridRow: 2, GridCol: 0},
	{Hiragana: "し", Katakana: "シ", Romaji: "shi", AltRomaji: "si", RowGroup: "sa", GridRow: 2, GridCol: 1},
	{Hiragana: "す", Katakana: "ス", Romaji: "su", RowGroup: "sa", GridRow: 2, GridCol: 2},
	{Hiragana: "せ", Katakana: "セ", Romaji: "se", RowGroup: "sa", GridRow: 2, GridCol: 3},
	{Hiragana: "そ", Katakana: "ソ", Romaji: "so", RowGroup: "sa", GridRow: 2, GridCol: 4},

	// Baris ta (row 3)
	{Hiragana: "た", Katakana: "タ", Romaji: "ta", RowGroup: "ta", GridRow: 3, GridCol: 0},
	{Hiragana: "ち", Katakana: "チ", Romaji: "chi", AltRomaji: "ti", RowGroup: "ta", GridRow: 3, GridCol: 1},
	{Hiragana: "つ", Katakana: "ツ", Romaji: "tsu", AltRomaji: "tu", RowGroup: "ta", GridRow: 3, GridCol: 2},
	{Hiragana: "て", Katakana: "テ", Romaji: "te", RowGroup: "ta", GridRow: 3, GridCol: 3},
	{Hiragana: "と", Katakana: "ト", Romaji: "to", RowGroup: "ta", GridRow: 3, GridCol: 4},

	// Baris na (row 4)
	{Hiragana: "な", Katakana: "ナ", Romaji: "na", RowGroup: "na", GridRow: 4, GridCol: 0},
	{Hiragana: "に", Katakana: "ニ", Romaji: "ni", RowGroup: "na", GridRow: 4, GridCol: 1},
	{Hiragana: "ぬ", Katakana: "ヌ", Romaji: "nu", RowGroup: "na", GridRow: 4, GridCol: 2},
	{Hiragana: "ね", Katakana: "ネ", Romaji: "ne", RowGroup: "na", GridRow: 4, GridCol: 3},
	{Hiragana: "の", Katakana: "ノ", Romaji: "no", RowGroup: "na", GridRow: 4, GridCol: 4},

	// Baris ha (row 5)
	{Hiragana: "は", Katakana: "ハ", Romaji: "ha", RowGroup: "ha", GridRow: 5, GridCol: 0},
	{Hiragana: "ひ", Katakana: "ヒ", Romaji: "hi", RowGroup: "ha", GridRow: 5, GridCol: 1},
	{Hiragana: "ふ", Katakana: "フ", Romaji: "fu", AltRomaji: "hu", RowGroup: "ha", GridRow: 5, GridCol: 2},
	{Hiragana: "へ", Katakana: "ヘ", Romaji: "he", RowGroup: "ha", GridRow: 5, GridCol: 3},
	{Hiragana: "ほ", Katakana: "ホ", Romaji: "ho", RowGroup: "ha", GridRow: 5, GridCol: 4},

	// Baris ma (row 6)
	{Hiragana: "ま", Katakana: "マ", Romaji: "ma", RowGroup: "ma", GridRow: 6, GridCol: 0},
	{Hiragana: "み", Katakana: "ミ", Romaji: "mi", RowGroup: "ma", GridRow: 6, GridCol: 1},
	{Hiragana: "む", Katakana: "ム", Romaji: "mu", RowGroup: "ma", GridRow: 6, GridCol: 2},
	{Hiragana: "め", Katakana: "メ", Romaji: "me", RowGroup: "ma", GridRow: 6, GridCol: 3},
	{Hiragana: "も", Katakana: "モ", Romaji: "mo", RowGroup: "ma", GridRow: 6, GridCol: 4},

	// Baris ya (row 7)
	{Hiragana: "や", Katakana: "ヤ", Romaji: "ya", RowGroup: "ya", GridRow: 7, GridCol: 0},
	{Hiragana: "ゆ", Katakana: "ユ", Romaji: "yu", RowGroup: "ya", GridRow: 7, GridCol: 2},
	{Hiragana: "よ", Katakana: "ヨ", Romaji: "yo", RowGroup: "ya", GridRow: 7, GridCol: 4},

	// Baris ra (row 8)
	{Hiragana: "ら", Katakana: "ラ", Romaji: "ra", RowGroup: "ra", GridRow: 8, GridCol: 0},
	{Hiragana: "り", Katakana: "リ", Romaji: "ri", RowGroup: "ra", GridRow: 8, GridCol: 1},
	{Hiragana: "る", Katakana: "ル", Romaji: "ru", RowGroup: "ra", GridRow: 8, GridCol: 2},
	{Hiragana: "れ", Katakana: "レ", Romaji: "re", RowGroup: "ra", GridRow: 8, GridCol: 3},
	{Hiragana: "ろ", Katakana: "ロ", Romaji: "ro", RowGroup: "ra", GridRow: 8, GridCol: 4},

	// Baris wa + n (row 9 & row 10)
	{Hiragana: "わ", Katakana: "ワ", Romaji: "wa", RowGroup: "wa", GridRow: 9, GridCol: 0},
	{Hiragana: "を", Katakana: "ヲ", Romaji: "wo", AltRomaji: "o", RowGroup: "wa", GridRow: 9, GridCol: 4},
	{Hiragana: "ん", Katakana: "ン", Romaji: "n", AltRomaji: "nn", RowGroup: "wa", GridRow: 10, GridCol: 0},
}

// DefaultKanaSeed returns the 46 basic Hiragana and 46 basic Katakana characters.
func DefaultKanaSeed() []models.KanaCharacter {
	result := make([]models.KanaCharacter, 0, len(gojuonSpecs)*2)

	for i, s := range gojuonSpecs {
		result = append(result, models.KanaCharacter{
			Script:    "hiragana",
			Character: s.Hiragana,
			Romaji:    s.Romaji,
			AltRomaji: s.AltRomaji,
			RowGroup:  s.RowGroup,
			GridRow:   s.GridRow,
			GridCol:   s.GridCol,
			SortOrder: i + 1,
		})
	}

	for i, s := range gojuonSpecs {
		result = append(result, models.KanaCharacter{
			Script:    "katakana",
			Character: s.Katakana,
			Romaji:    s.Romaji,
			AltRomaji: s.AltRomaji,
			RowGroup:  s.RowGroup,
			GridRow:   s.GridRow,
			GridCol:   s.GridCol,
			SortOrder: i + 1,
		})
	}

	return result
}

// SeedKana idempotently inserts the 92 basic Kana characters into the database.
func SeedKana(db *gorm.DB) error {
	var existing []models.KanaCharacter
	if err := db.Select("script", "character").Find(&existing).Error; err != nil {
		return err
	}

	existingSet := make(map[string]struct{}, len(existing))
	for _, item := range existing {
		existingSet[item.Script+":"+item.Character] = struct{}{}
	}

	seed := DefaultKanaSeed()
	toInsert := make([]models.KanaCharacter, 0, len(seed))
	for _, k := range seed {
		if _, exists := existingSet[k.Script+":"+k.Character]; !exists {
			toInsert = append(toInsert, k)
		}
	}

	if len(toInsert) == 0 {
		return nil
	}

	return db.CreateInBatches(toInsert, 50).Error
}
