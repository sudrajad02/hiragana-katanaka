export type KanaScript = "hiragana" | "katakana";
export type ScriptFilter = "hiragana" | "katakana" | "mixed";
export type HistoryScriptFilter = ScriptFilter | "kanji";
export type QuizSubject = "kana" | "kanji";
export type TimerMode = "countup" | "countdown";
export type QuizMode = "multiple_choice" | "typing";
export type QuizDirection = "kana_to_romaji" | "romaji_to_kana";
export type KanjiQuestionType =
  | "kanji_to_meaning"
  | "meaning_to_kanji"
  | "kanji_to_reading"
  | "vocab_reading"
  | "mixed";
export type KanjiReadingType = "kunyomi" | "onyomi" | "";
export type RowGroup =
  | "a"
  | "ka"
  | "sa"
  | "ta"
  | "na"
  | "ha"
  | "ma"
  | "ya"
  | "ra"
  | "wa";

export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface KanaCharacter {
  id: number;
  script: KanaScript;
  character: string;
  romaji: string;
  alt_romaji: string;
  row_group: RowGroup;
  grid_row: number;
  grid_col: number;
  sort_order: number;
}

export interface KanaStat {
  kana_id: number;
  total_attempts: number;
  correct_count: number;
  wrong_count: number;
  accuracy_percent: number;
}

export interface WritingProgress {
  kana_id: number;
  completed_count: number;
  perfect_count: number;
  total_mistakes: number;
  last_practiced_at: string;
}

export interface KanaWithStat extends KanaCharacter {
  stats: KanaStat | null;
  writing_progress: WritingProgress | null;
}

export interface GenerateQuizRequest {
  script_filter: ScriptFilter;
  quiz_mode: QuizMode;
  direction: QuizDirection;
  row_groups?: RowGroup[];
  question_count?: number;
  weakness_drill?: boolean;
  kana_ids?: number[];
  timer_mode?: TimerMode;
  time_limit_seconds?: number;
}

export interface QuizQuestionDTO {
  question_number: number;
  kana_id: number;
  prompt_text: string;
  prompt_script: KanaScript;
  row_group: RowGroup;
  options?: string[];
}

export interface GeneratedQuizResponse {
  script_filter: ScriptFilter;
  quiz_mode: QuizMode;
  direction: QuizDirection;
  is_weakness_drill: boolean;
  row_groups: RowGroup[];
  timer_mode: TimerMode;
  time_limit_seconds: number;
  total_questions: number;
  questions: QuizQuestionDTO[];
}

export interface SubmitAnswerInput {
  question_number: number;
  kana_id: number;
  options?: string[];
  user_answer: string;
}

export interface SubmitQuizRequest {
  script_filter: ScriptFilter;
  quiz_mode: QuizMode;
  direction: QuizDirection;
  is_weakness_drill: boolean;
  row_groups: RowGroup[];
  timer_mode?: TimerMode;
  time_limit_seconds?: number;
  duration_seconds: number;
  answers: SubmitAnswerInput[];
}

export interface QuizAnswer {
  id: number;
  attempt_id: number;
  question_number: number;
  kana_id: number;
  kana: KanaCharacter;
  prompt_text: string;
  prompt_script: KanaScript;
  expected_answer: string;
  user_answer: string;
  is_correct: boolean;
  is_answered: boolean;
  options_json?: string;
}

export interface KanjiVocabExample {
  id: number;
  kanji_id: number;
  word: string;
  reading_kana: string;
  reading_romaji: string;
  meaning_id: string;
  sort_order: number;
}

export interface KanjiCharacter {
  id: number;
  character: string;
  category: string;
  jlpt_level: string;
  meaning_id: string;
  onyomi_kana: string;
  onyomi_romaji: string;
  kunyomi_kana: string;
  kunyomi_romaji: string;
  quiz_onyomi: string;
  quiz_kunyomi: string;
  stroke_count: number;
  mnemonic_id: string;
  sort_order: number;
  examples?: KanjiVocabExample[];
}

export interface KanjiStat {
  kanji_id: number;
  total_attempts: number;
  correct_count: number;
  wrong_count: number;
  accuracy_percent: number;
}

export interface KanjiWritingProgress {
  kanji_id: number;
  completed_count: number;
  perfect_count: number;
  total_mistakes: number;
  last_practiced_at: string;
}

export interface KanjiWithStat extends KanjiCharacter {
  stats: KanjiStat | null;
  writing_progress: KanjiWritingProgress | null;
}

export interface KanjiCategorySummary {
  id: string;
  label_id: string;
  jlpt_level: string;
  count: number;
}

export interface GenerateKanjiQuizRequest {
  category?: string;
  question_type: KanjiQuestionType;
  question_count?: number;
  weakness_drill?: boolean;
  kanji_ids?: number[];
  timer_mode?: TimerMode;
  time_limit_seconds?: number;
}

export interface KanjiQuestionDTO {
  question_number: number;
  kanji_id: number;
  vocab_example_id?: number;
  question_type: Exclude<KanjiQuestionType, "mixed">;
  reading_type?: KanjiReadingType;
  prompt_text: string;
  prompt_hint?: string;
  category: string;
  options: string[];
}

export interface GeneratedKanjiQuizResponse {
  category: string;
  question_type: KanjiQuestionType;
  is_weakness_drill: boolean;
  timer_mode: TimerMode;
  time_limit_seconds: number;
  total_questions: number;
  questions: KanjiQuestionDTO[];
}

export interface SubmitKanjiAnswerInput {
  question_number: number;
  kanji_id: number;
  vocab_example_id?: number;
  question_type: Exclude<KanjiQuestionType, "mixed">;
  reading_type?: KanjiReadingType;
  options?: string[];
  user_answer: string;
}

export interface SubmitKanjiQuizRequest {
  category: string;
  question_type: KanjiQuestionType;
  is_weakness_drill: boolean;
  timer_mode?: TimerMode;
  time_limit_seconds?: number;
  duration_seconds: number;
  answers: SubmitKanjiAnswerInput[];
}

export interface KanjiQuizAnswer {
  id: number;
  attempt_id: number;
  question_number: number;
  kanji_id: number;
  kanji: KanjiCharacter;
  vocab_example_id?: number;
  question_type: Exclude<KanjiQuestionType, "mixed">;
  reading_type?: KanjiReadingType;
  prompt_text: string;
  prompt_hint?: string;
  expected_answer: string;
  expected_romaji?: string;
  user_answer: string;
  is_correct: boolean;
  is_answered: boolean;
  options_json?: string;
}

export interface QuizAttempt {
  id: number;
  user_id: number;
  subject: QuizSubject;
  script_filter: HistoryScriptFilter;
  quiz_mode: QuizMode;
  direction: QuizDirection | KanjiQuestionType;
  kanji_category?: string;
  is_weakness_drill: boolean;
  row_groups: string;
  timer_mode: TimerMode;
  time_limit_seconds: number;
  passed_n5: boolean;
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  unanswered_count: number;
  score_percent: number;
  duration_seconds: number;
  created_at: string;
  answers?: QuizAnswer[];
  kanji_answers?: KanjiQuizAnswer[];
}

export interface WeakKanaItem {
  kana: KanaCharacter;
  total_attempts: number;
  correct_count: number;
  wrong_count: number;
  accuracy_percent: number;
}

export interface WeakKanjiItem {
  kanji: KanjiCharacter;
  total_attempts: number;
  correct_count: number;
  wrong_count: number;
  accuracy_percent: number;
}

export interface N5PillarProgress {
  id: string;
  label: string;
  mastered_count: number;
  total_count: number;
  mastery_percent: number;
  average_accuracy: number | null;
}

export interface N5ReadinessSummary {
  overall_percent: number;
  total_mastered_items: number;
  total_active_items: number;
  passing_threshold: number;
  pillars: N5PillarProgress[];
}

export interface OverviewStatsResponse {
  total_attempts: number;
  average_score: number;
  best_score: number;
  total_questions_answered: number;
  hiragana_accuracy: number | null;
  katakana_accuracy: number | null;
  kanji_accuracy: number | null;
  weakest_kana: WeakKanaItem[];
  total_weak_kana_count: number;
  weakest_kanji: WeakKanjiItem[];
  total_weak_kanji_count: number;
  n5_readiness: N5ReadinessSummary;
  recent_attempts: QuizAttempt[];
}

export interface HistoryResponse {
  items: QuizAttempt[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}
