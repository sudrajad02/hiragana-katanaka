import type {
  HistoryScriptFilter,
  KanaScript,
  KanjiQuestionType,
  KanjiReadingType,
  QuizDirection,
  QuizMode,
  RowGroup,
  ScriptFilter,
  TimerMode,
} from "@/types/api";

export interface RowGroupOption {
  id: RowGroup;
  hiraganaLabel: string;
  katakanaLabel: string;
  title: string;
  countPerScript: number;
}

export const ROW_GROUP_OPTIONS: RowGroupOption[] = [
  { id: "a", hiraganaLabel: "あ", katakanaLabel: "ア", title: "Baris A", countPerScript: 5 },
  { id: "ka", hiraganaLabel: "か", katakanaLabel: "カ", title: "Baris Ka", countPerScript: 5 },
  { id: "sa", hiraganaLabel: "さ", katakanaLabel: "サ", title: "Baris Sa", countPerScript: 5 },
  { id: "ta", hiraganaLabel: "た", katakanaLabel: "タ", title: "Baris Ta", countPerScript: 5 },
  { id: "na", hiraganaLabel: "な", katakanaLabel: "ナ", title: "Baris Na", countPerScript: 5 },
  { id: "ha", hiraganaLabel: "は", katakanaLabel: "ハ", title: "Baris Ha", countPerScript: 5 },
  { id: "ma", hiraganaLabel: "ま", katakanaLabel: "マ", title: "Baris Ma", countPerScript: 5 },
  { id: "ya", hiraganaLabel: "や", katakanaLabel: "ヤ", title: "Baris Ya", countPerScript: 3 },
  { id: "ra", hiraganaLabel: "ら", katakanaLabel: "ラ", title: "Baris Ra", countPerScript: 5 },
  { id: "wa", hiraganaLabel: "わ・ん", katakanaLabel: "ワ・ン", title: "Baris Wa & N", countPerScript: 3 },
];

export const ALL_ROW_GROUPS: RowGroup[] = ROW_GROUP_OPTIONS.map((r) => r.id);

export const ACTIVE_QUIZ_STORAGE_KEY = "kanatest_active_session";

export function formatScriptLabel(
  script: HistoryScriptFilter | ScriptFilter | KanaScript
): string {
  switch (script) {
    case "hiragana":
      return "Hiragana";
    case "katakana":
      return "Katakana";
    case "mixed":
      return "Campuran";
    case "kanji":
      return "Kanji N5";
  }
}

export function formatModeLabel(mode: QuizMode): string {
  return mode === "multiple_choice" ? "Pilihan Ganda" : "Ketik Romaji";
}

export function formatDirectionLabel(
  direction: QuizDirection | KanjiQuestionType
): string {
  switch (direction) {
    case "kana_to_romaji":
      return "Kana → Romaji";
    case "romaji_to_kana":
      return "Romaji → Kana";
    case "kanji_to_meaning":
      return "Kanji → Arti";
    case "meaning_to_kanji":
      return "Arti → Kanji";
    case "kanji_to_reading":
      return "Kanji → Bacaan";
    case "vocab_reading":
      return "Bacaan Kosakata N5";
    case "mixed":
      return "Campuran N5";
  }
}

export function formatKanjiCategoryLabel(category: string): string {
  switch (category) {
    case "nature":
      return "Alam";
    case "all":
      return "Semua N5";
    default:
      return category ? category.charAt(0).toUpperCase() + category.slice(1) : "Umum";
  }
}

export function formatReadingTypeLabel(readingType?: KanjiReadingType): string {
  if (readingType === "kunyomi") return "Kun'yomi (Hiragana)";
  if (readingType === "onyomi") return "On'yomi (Katakana)";
  return "Bacaan Kanji";
}

export function formatTimerModeLabel(timerMode: TimerMode): string {
  return timerMode === "countdown" ? "Timer Mundur" : "Timer Maju";
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDateTimeID(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
