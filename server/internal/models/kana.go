package models

// KanaCharacter represents one of the 46 basic Hiragana or 46 basic Katakana characters.
type KanaCharacter struct {
	ID        uint   `gorm:"primaryKey" json:"id"`
	Script    string `gorm:"size:16;not null;uniqueIndex:idx_script_char;index" json:"script"`
	Character string `gorm:"size:8;not null;uniqueIndex:idx_script_char" json:"character"`
	Romaji    string `gorm:"size:16;not null" json:"romaji"`
	AltRomaji string `gorm:"size:64;not null;default:''" json:"alt_romaji"`
	RowGroup  string `gorm:"size:16;not null;index" json:"row_group"`
	GridRow   int    `gorm:"not null" json:"grid_row"`
	GridCol   int    `gorm:"not null" json:"grid_col"`
	SortOrder int    `gorm:"not null" json:"sort_order"`
}
