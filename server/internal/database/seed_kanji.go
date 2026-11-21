package database

import (
	"hiragana-katakana-test/server/internal/models"

	"gorm.io/gorm"
)

// DefaultKanjiSeed returns the 15 core JLPT N5 Nature Kanji with N5 vocabulary examples.
func DefaultKanjiSeed() []models.KanjiCharacter {
	return []models.KanjiCharacter{
		{
			Character:     "日",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Matahari / Hari",
			OnyomiKana:    "ニチ・ジツ",
			OnyomiRomaji:  "nichi, jitsu",
			KunyomiKana:   "ひ・か",
			KunyomiRomaji: "hi, ka",
			QuizOnyomi:    "ニチ",
			QuizKunyomi:   "ひ",
			StrokeCount:   4,
			MnemonicID:    "Bentuk kotak dengan garis tengah melambangkan matahari yang bersinar dan terbit setiap hari.",
			SortOrder:     1,
			Examples: []models.KanjiVocabExample{
				{Word: "日本", ReadingKana: "にほん", ReadingRomaji: "nihon", MeaningID: "Jepang", Distractors: "にちほん,ひほん,にっぽ", SortOrder: 1},
				{Word: "毎日", ReadingKana: "まいにち", ReadingRomaji: "mainichi", MeaningID: "Setiap hari", Distractors: "まいひ,まいじつ,まいび", SortOrder: 2},
				{Word: "日曜日", ReadingKana: "にちようび", ReadingRomaji: "nichiyoubi", MeaningID: "Hari Minggu", Distractors: "ひようび,じつようび,にようび", SortOrder: 3},
			},
		},
		{
			Character:     "月",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Bulan",
			OnyomiKana:    "ゲツ・ガツ",
			OnyomiRomaji:  "getsu, gatsu",
			KunyomiKana:   "つき",
			KunyomiRomaji: "tsuki",
			QuizOnyomi:    "ゲツ",
			QuizKunyomi:   "つき",
			StrokeCount:   4,
			MnemonicID:    "Menyerupai bentuk bulan sabit dengan dua garis awan tipis yang melintasinya.",
			SortOrder:     2,
			Examples: []models.KanjiVocabExample{
				{Word: "月曜日", ReadingKana: "げつようび", ReadingRomaji: "getsuyoubi", MeaningID: "Hari Senin", Distractors: "がつようび,つきようび,けつようび", SortOrder: 1},
				{Word: "今月", ReadingKana: "こんげつ", ReadingRomaji: "kongetsu", MeaningID: "Bulan ini", Distractors: "こんがつ,いまつき,こんつき", SortOrder: 2},
				{Word: "一月", ReadingKana: "いちがつ", ReadingRomaji: "ichigatsu", MeaningID: "Januari", Distractors: "いちげつ,ひとつき,いっがつ", SortOrder: 3},
			},
		},
		{
			Character:     "火",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Api",
			OnyomiKana:    "カ",
			OnyomiRomaji:  "ka",
			KunyomiKana:   "ひ",
			KunyomiRomaji: "hi",
			QuizOnyomi:    "カ",
			QuizKunyomi:   "ひ",
			StrokeCount:   4,
			MnemonicID:    "Menyerupai kobaran lidah api yang menyala ke atas disertai percikan di kiri dan kanan.",
			SortOrder:     3,
			Examples: []models.KanjiVocabExample{
				{Word: "火曜日", ReadingKana: "かようび", ReadingRomaji: "kayoubi", MeaningID: "Hari Selasa", Distractors: "ひようび,がようび,こようび", SortOrder: 1},
				{Word: "火事", ReadingKana: "かじ", ReadingRomaji: "kaji", MeaningID: "Kebakaran", Distractors: "ひじ,かち,がじ", SortOrder: 2},
				{Word: "火", ReadingKana: "ひ", ReadingRomaji: "hi", MeaningID: "Api", Distractors: "か,き,みず", SortOrder: 3},
			},
		},
		{
			Character:     "水",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Air",
			OnyomiKana:    "スイ",
			OnyomiRomaji:  "sui",
			KunyomiKana:   "みず",
			KunyomiRomaji: "mizu",
			QuizOnyomi:    "スイ",
			QuizKunyomi:   "みず",
			StrokeCount:   4,
			MnemonicID:    "Garis vertikal tengah seperti arus utama air dengan percikan aliran di kedua sisinya.",
			SortOrder:     4,
			Examples: []models.KanjiVocabExample{
				{Word: "水", ReadingKana: "みず", ReadingRomaji: "mizu", MeaningID: "Air", Distractors: "すい,みす,うみ", SortOrder: 1},
				{Word: "水曜日", ReadingKana: "すいようび", ReadingRomaji: "suiyoubi", MeaningID: "Hari Rabu", Distractors: "みずようび,ずいようび,しゅうようび", SortOrder: 2},
				{Word: "水泳", ReadingKana: "すいえい", ReadingRomaji: "suiei", MeaningID: "Berenang", Distractors: "みずえい,すえい,ずいえい", SortOrder: 3},
			},
		},
		{
			Character:     "木",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Pohon / Kayu",
			OnyomiKana:    "モク・ボク",
			OnyomiRomaji:  "moku, boku",
			KunyomiKana:   "き",
			KunyomiRomaji: "ki",
			QuizOnyomi:    "モク",
			QuizKunyomi:   "き",
			StrokeCount:   4,
			MnemonicID:    "Gambar sebatang pohon: garis lurus batang, palang dahan di atas, dan akar menjulur ke bawah.",
			SortOrder:     5,
			Examples: []models.KanjiVocabExample{
				{Word: "木", ReadingKana: "き", ReadingRomaji: "ki", MeaningID: "Pohon", Distractors: "もく,ぎ,ひ", SortOrder: 1},
				{Word: "木曜日", ReadingKana: "もくようび", ReadingRomaji: "mokuyoubi", MeaningID: "Hari Kamis", Distractors: "きようび,ぼくようび,もようび", SortOrder: 2},
				{Word: "木の下", ReadingKana: "きのした", ReadingRomaji: "kinoshita", MeaningID: "Di bawah pohon", Distractors: "もくのした,ぎのした,きのうえ", SortOrder: 3},
			},
		},
		{
			Character:     "金",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Emas / Uang / Logam",
			OnyomiKana:    "キン・コン",
			OnyomiRomaji:  "kin, kon",
			KunyomiKana:   "かね",
			KunyomiRomaji: "kane",
			QuizOnyomi:    "キン",
			QuizKunyomi:   "かね",
			StrokeCount:   8,
			MnemonicID:    "Atap gunung di atas menutupi tanah (土) yang menyimpan dua bongkahan biji emas berkilau.",
			SortOrder:     6,
			Examples: []models.KanjiVocabExample{
				{Word: "お金", ReadingKana: "おかね", ReadingRomaji: "okane", MeaningID: "Uang", Distractors: "おきん,おがね,おこん", SortOrder: 1},
				{Word: "金曜日", ReadingKana: "きんようび", ReadingRomaji: "kinyoubi", MeaningID: "Hari Jumat", Distractors: "かねようび,こんようび,ぎんようび", SortOrder: 2},
				{Word: "金色", ReadingKana: "きんいろ", ReadingRomaji: "kin'iro", MeaningID: "Warna emas", Distractors: "かねいろ,こんいろ,ぎんいろ", SortOrder: 3},
			},
		},
		{
			Character:     "土",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Tanah",
			OnyomiKana:    "ド・ト",
			OnyomiRomaji:  "do, to",
			KunyomiKana:   "つち",
			KunyomiRomaji: "tsuchi",
			QuizOnyomi:    "ド",
			QuizKunyomi:   "つち",
			StrokeCount:   3,
			MnemonicID:    "Garis dasar panjang adalah permukaan bumi, dengan tunas kecil atau gundukan tanah tumbuh di atasnya.",
			SortOrder:     7,
			Examples: []models.KanjiVocabExample{
				{Word: "土曜日", ReadingKana: "どようび", ReadingRomaji: "doyoubi", MeaningID: "Hari Sabtu", Distractors: "とようび,つちようび,どうようび", SortOrder: 1},
				{Word: "土", ReadingKana: "つち", ReadingRomaji: "tsuchi", MeaningID: "Tanah", Distractors: "ど,と,いし", SortOrder: 2},
				{Word: "土地", ReadingKana: "とち", ReadingRomaji: "tochi", MeaningID: "Lahan / Tanah", Distractors: "どち,つち,どじ", SortOrder: 3},
			},
		},
		{
			Character:     "山",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Gunung",
			OnyomiKana:    "サン",
			OnyomiRomaji:  "san",
			KunyomiKana:   "やま",
			KunyomiRomaji: "yama",
			QuizOnyomi:    "サン",
			QuizKunyomi:   "やま",
			StrokeCount:   3,
			MnemonicID:    "Tiga garis tegak menyerupai siluet tiga puncak pegunungan yang menjulang.",
			SortOrder:     8,
			Examples: []models.KanjiVocabExample{
				{Word: "山", ReadingKana: "やま", ReadingRomaji: "yama", MeaningID: "Gunung", Distractors: "さん,かわ,た", SortOrder: 1},
				{Word: "富士山", ReadingKana: "ふじさん", ReadingRomaji: "fujisan", MeaningID: "Gunung Fuji", Distractors: "ふじやま,ぶじさん,ふしさん", SortOrder: 2},
				{Word: "火山", ReadingKana: "かざん", ReadingRomaji: "kazan", MeaningID: "Gunung berapi", Distractors: "かやま,ひやま,かさん", SortOrder: 3},
			},
		},
		{
			Character:     "川",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Sungai",
			OnyomiKana:    "セン",
			OnyomiRomaji:  "sen",
			KunyomiKana:   "かわ",
			KunyomiRomaji: "kawa",
			QuizOnyomi:    "",
			QuizKunyomi:   "かわ",
			StrokeCount:   3,
			MnemonicID:    "Tiga garis lengkung vertikal menggambarkan aliran air sungai yang terus mengalir.",
			SortOrder:     9,
			Examples: []models.KanjiVocabExample{
				{Word: "川", ReadingKana: "かわ", ReadingRomaji: "kawa", MeaningID: "Sungai", Distractors: "やま,せん,みず", SortOrder: 1},
				{Word: "小川", ReadingKana: "おがわ", ReadingRomaji: "ogawa", MeaningID: "Sungai kecil", Distractors: "こかわ,しょうせん,おかわ", SortOrder: 2},
				{Word: "川口", ReadingKana: "かわぐち", ReadingRomaji: "kawaguchi", MeaningID: "Muara sungai", Distractors: "かわくち,せんこう,がわくち", SortOrder: 3},
			},
		},
		{
			Character:     "田",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Sawah",
			OnyomiKana:    "デン",
			OnyomiRomaji:  "den",
			KunyomiKana:   "た",
			KunyomiRomaji: "ta",
			QuizOnyomi:    "",
			QuizKunyomi:   "た",
			StrokeCount:   5,
			MnemonicID:    "Tampak seperti petakan sawah dilihat dari atas dengan pematang bersilang di tengahnya.",
			SortOrder:     10,
			Examples: []models.KanjiVocabExample{
				{Word: "田んぼ", ReadingKana: "たんぼ", ReadingRomaji: "tanbo", MeaningID: "Sawah", Distractors: "たぼ,でんぼ,だんぼ", SortOrder: 1},
				{Word: "田中", ReadingKana: "たなか", ReadingRomaji: "tanaka", MeaningID: "Tanaka (nama marga)", Distractors: "だなか,でんちゅう,たな", SortOrder: 2},
				{Word: "山田", ReadingKana: "やまだ", ReadingRomaji: "yamada", MeaningID: "Yamada (nama marga)", Distractors: "やまた,さんでん,さんた", SortOrder: 3},
			},
		},
		{
			Character:     "雨",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Hujan",
			OnyomiKana:    "ウ",
			OnyomiRomaji:  "u",
			KunyomiKana:   "あめ",
			KunyomiRomaji: "ame",
			QuizOnyomi:    "ウ",
			QuizKunyomi:   "あめ",
			StrokeCount:   8,
			MnemonicID:    "Garis langit di atas dengan bingkai awan serta empat titik rintik hujan turun di dalamnya.",
			SortOrder:     11,
			Examples: []models.KanjiVocabExample{
				{Word: "雨", ReadingKana: "あめ", ReadingRomaji: "ame", MeaningID: "Hujan", Distractors: "う,あま,ゆき", SortOrder: 1},
				{Word: "大雨", ReadingKana: "おおあめ", ReadingRomaji: "ooame", MeaningID: "Hujan deras", Distractors: "だいあめ,おあめ,たいう", SortOrder: 2},
				{Word: "雨天", ReadingKana: "うてん", ReadingRomaji: "uten", MeaningID: "Cuaca hujan", Distractors: "あめてん,うでん,あまでん", SortOrder: 3},
			},
		},
		{
			Character:     "天",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Langit / Surga",
			OnyomiKana:    "テン",
			OnyomiRomaji:  "ten",
			KunyomiKana:   "あめ・あま",
			KunyomiRomaji: "ame, ama",
			QuizOnyomi:    "テン",
			QuizKunyomi:   "",
			StrokeCount:   4,
			MnemonicID:    "Kanji 大 (orang besar merentangkan tangan) dengan garis langit tinggi tepat di atas kepalanya.",
			SortOrder:     12,
			Examples: []models.KanjiVocabExample{
				{Word: "天気", ReadingKana: "てんき", ReadingRomaji: "tenki", MeaningID: "Cuaca", Distractors: "でんき,げんき,てんぎ", SortOrder: 1},
				{Word: "天国", ReadingKana: "てんごく", ReadingRomaji: "tengoku", MeaningID: "Surga", Distractors: "でんごく,てんこく,あまくに", SortOrder: 2},
				{Word: "天ぷら", ReadingKana: "てんぷら", ReadingRomaji: "tenpura", MeaningID: "Tempura", Distractors: "でんぷら,てんぶら,てぷら", SortOrder: 3},
			},
		},
		{
			Character:     "気",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Udara / Energi / Perasaan",
			OnyomiKana:    "キ・ケ",
			OnyomiRomaji:  "ki, ke",
			KunyomiKana:   "",
			KunyomiRomaji: "",
			QuizOnyomi:    "キ",
			QuizKunyomi:   "",
			StrokeCount:   6,
			MnemonicID:    "Uap yang membubung naik ke udara seperti energi dan semangat yang mengalir.",
			SortOrder:     13,
			Examples: []models.KanjiVocabExample{
				{Word: "元気", ReadingKana: "げんき", ReadingRomaji: "genki", MeaningID: "Sehat / Bersemangat", Distractors: "てんき,けんき,げんぎ", SortOrder: 1},
				{Word: "電気", ReadingKana: "でんき", ReadingRomaji: "denki", MeaningID: "Listrik / Lampu", Distractors: "てんき,でんぎ,げんき", SortOrder: 2},
				{Word: "気持ち", ReadingKana: "きもち", ReadingRomaji: "kimochi", MeaningID: "Perasaan", Distractors: "けもち,きもじ,ぎもち", SortOrder: 3},
			},
		},
		{
			Character:     "花",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Bunga",
			OnyomiKana:    "カ",
			OnyomiRomaji:  "ka",
			KunyomiKana:   "はな",
			KunyomiRomaji: "hana",
			QuizOnyomi:    "カ",
			QuizKunyomi:   "はな",
			StrokeCount:   7,
			MnemonicID:    "Radikal rumput/tumbuhan (艹) di atas kanji 化 (berubah): tumbuhan yang mekar berubah menjadi bunga.",
			SortOrder:     14,
			Examples: []models.KanjiVocabExample{
				{Word: "花", ReadingKana: "はな", ReadingRomaji: "hana", MeaningID: "Bunga", Distractors: "か,はね,ばな", SortOrder: 1},
				{Word: "花火", ReadingKana: "はなび", ReadingRomaji: "hanabi", MeaningID: "Kembang api", Distractors: "はなひ,かか,ばなび", SortOrder: 2},
				{Word: "花見", ReadingKana: "はなみ", ReadingRomaji: "hanami", MeaningID: "Melihat bunga sakura", Distractors: "かみ,はなび,ばなみ", SortOrder: 3},
			},
		},
		{
			Character:     "空",
			Category:      "nature",
			JLPTLevel:     "N5",
			MeaningID:     "Langit / Kosong",
			OnyomiKana:    "クウ",
			OnyomiRomaji:  "kuu",
			KunyomiKana:   "そら・あ(く)・から",
			KunyomiRomaji: "sora, aku, kara",
			QuizOnyomi:    "クウ",
			QuizKunyomi:   "そら",
			StrokeCount:   8,
			MnemonicID:    "Bagian atas berbentuk gua/ruang (穴) di atas kerja (工): ruang luas yang kosong seperti langit terbuka.",
			SortOrder:     15,
			Examples: []models.KanjiVocabExample{
				{Word: "空", ReadingKana: "そら", ReadingRomaji: "sora", MeaningID: "Langit", Distractors: "くう,から,うみ", SortOrder: 1},
				{Word: "空気", ReadingKana: "くうき", ReadingRomaji: "kuuki", MeaningID: "Udara", Distractors: "そらき,くき,ぐうき", SortOrder: 2},
				{Word: "空港", ReadingKana: "くうこう", ReadingRomaji: "kuukou", MeaningID: "Bandara", Distractors: "そらこう,くこう,くうごう", SortOrder: 3},
			},
		},
	}
}

// SeedKanji idempotently inserts JLPT N5 Kanji characters and their vocabulary examples.
func SeedKanji(db *gorm.DB) error {
	seed := DefaultKanjiSeed()

	var existing []models.KanjiCharacter
	if err := db.Preload("Examples").Find(&existing).Error; err != nil {
		return err
	}

	existingByChar := make(map[string]models.KanjiCharacter, len(existing))
	for _, k := range existing {
		existingByChar[k.Character] = k
	}

	return db.Transaction(func(tx *gorm.DB) error {
		for _, item := range seed {
			found, exists := existingByChar[item.Character]
			if !exists {
				toCreate := item
				if err := tx.Create(&toCreate).Error; err != nil {
					return err
				}
				continue
			}

			existingWords := make(map[string]struct{}, len(found.Examples))
			for _, ex := range found.Examples {
				existingWords[ex.Word] = struct{}{}
			}
			for _, ex := range item.Examples {
				if _, ok := existingWords[ex.Word]; ok {
					continue
				}
				newEx := ex
				newEx.ID = 0
				newEx.KanjiID = found.ID
				if err := tx.Create(&newEx).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
}
