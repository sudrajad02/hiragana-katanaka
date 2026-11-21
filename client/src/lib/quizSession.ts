import { ACTIVE_QUIZ_STORAGE_KEY } from "@/lib/kanaMeta";
import type {
  GeneratedKanjiQuizResponse,
  GeneratedQuizResponse,
  TimerMode,
} from "@/types/api";

export interface StoredKanaQuizSession {
  subject: "kana";
  quiz: GeneratedQuizResponse;
  timerMode: TimerMode;
  timeLimitSeconds: number;
  answers: Record<number, string>;
  startedAt: number;
}

export interface StoredKanjiQuizSession {
  subject: "kanji";
  quiz: GeneratedKanjiQuizResponse;
  timerMode: TimerMode;
  timeLimitSeconds: number;
  answers: Record<number, string>;
  startedAt: number;
}

export type StoredQuizSession = StoredKanaQuizSession | StoredKanjiQuizSession;

export function saveActiveQuizSession(
  quiz: GeneratedQuizResponse,
  timerMode: TimerMode = quiz.timer_mode ?? "countup",
  timeLimitSeconds = quiz.time_limit_seconds ?? 0
): StoredKanaQuizSession {
  const session: StoredKanaQuizSession = {
    subject: "kana",
    quiz,
    timerMode,
    timeLimitSeconds,
    answers: {},
    startedAt: Date.now(),
  };
  sessionStorage.setItem(ACTIVE_QUIZ_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function saveActiveKanjiSession(
  quiz: GeneratedKanjiQuizResponse,
  timerMode: TimerMode = quiz.timer_mode ?? "countup",
  timeLimitSeconds = quiz.time_limit_seconds ?? 0
): StoredKanjiQuizSession {
  const session: StoredKanjiQuizSession = {
    subject: "kanji",
    quiz,
    timerMode,
    timeLimitSeconds,
    answers: {},
    startedAt: Date.now(),
  };
  sessionStorage.setItem(ACTIVE_QUIZ_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function loadActiveQuizSession(): StoredQuizSession | null {
  const raw = sessionStorage.getItem(ACTIVE_QUIZ_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredQuizSession> & {
      quiz?: {
        questions?: unknown[];
        timer_mode?: TimerMode;
        time_limit_seconds?: number;
      };
    };
    if (!parsed || !parsed.quiz || !Array.isArray(parsed.quiz.questions)) {
      return null;
    }

    if (parsed.subject === "kanji") {
      return {
        subject: "kanji",
        quiz: parsed.quiz as GeneratedKanjiQuizResponse,
        timerMode: parsed.timerMode ?? parsed.quiz.timer_mode ?? "countup",
        timeLimitSeconds:
          parsed.timeLimitSeconds ?? parsed.quiz.time_limit_seconds ?? 0,
        answers: parsed.answers ?? {},
        startedAt: parsed.startedAt ?? Date.now(),
      };
    }

    return {
      subject: "kana",
      quiz: parsed.quiz as GeneratedQuizResponse,
      timerMode: parsed.timerMode ?? parsed.quiz.timer_mode ?? "countup",
      timeLimitSeconds:
        parsed.timeLimitSeconds ?? parsed.quiz.time_limit_seconds ?? 0,
      answers: parsed.answers ?? {},
      startedAt: parsed.startedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

export function updateActiveQuizAnswers(answers: Record<number, string>): void {
  const existing = loadActiveQuizSession();
  if (!existing) return;
  existing.answers = answers;
  sessionStorage.setItem(ACTIVE_QUIZ_STORAGE_KEY, JSON.stringify(existing));
}

export function clearActiveQuizSession(): void {
  sessionStorage.removeItem(ACTIVE_QUIZ_STORAGE_KEY);
}
