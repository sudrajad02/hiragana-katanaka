import type {
  GeneratedKanjiQuizResponse,
  GeneratedQuizResponse,
  GenerateKanjiQuizRequest,
  GenerateQuizRequest,
  HistoryResponse,
  KanaScript,
  KanaWithStat,
  KanjiCategorySummary,
  KanjiWithStat,
  KanjiWritingProgress,
  OverviewStatsResponse,
  QuizAttempt,
  SubmitKanjiQuizRequest,
  SubmitQuizRequest,
  User,
  WritingProgress,
} from "@/types/api";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    const msg =
      typeof data.error === "string" && data.error.trim().length > 0
        ? data.error
        : "Terjadi kesalahan saat menghubungi server";
    throw new ApiError(msg, response.status);
  }

  return data as T;
}

export const authApi = {
  register: (payload: { username: string; email: string; password: string }) =>
    apiFetch<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { identifier: string; password: string }) =>
    apiFetch<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    apiFetch<{ message: string }>("/api/auth/logout", {
      method: "POST",
    }),
  me: () => apiFetch<{ user: User }>("/api/auth/me"),
};

export const kanaApi = {
  list: (script?: KanaScript) => {
    const qs = script ? `?script=${encodeURIComponent(script)}` : "";
    return apiFetch<{ items: KanaWithStat[] }>(`/api/kana${qs}`);
  },
  recordWritingPractice: (kanaId: number, payload: { mistakes: number }) =>
    apiFetch<{ writing_progress: WritingProgress }>(
      `/api/kana/${kanaId}/writing-practice`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};

export const quizApi = {
  generate: (payload: GenerateQuizRequest) =>
    apiFetch<GeneratedQuizResponse>("/api/quizzes/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  submit: (payload: SubmitQuizRequest) =>
    apiFetch<{ attempt: QuizAttempt }>("/api/quizzes/submit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  history: (params: {
    script_filter?: string;
    quiz_mode?: string;
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.script_filter && params.script_filter !== "all") {
      sp.set("script_filter", params.script_filter);
    }
    if (params.quiz_mode && params.quiz_mode !== "all") {
      sp.set("quiz_mode", params.quiz_mode);
    }
    if (params.page) sp.set("page", String(params.page));
    if (params.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return apiFetch<HistoryResponse>(`/api/quizzes/history${qs ? `?${qs}` : ""}`);
  },
  getAttempt: (id: number | string) =>
    apiFetch<{ attempt: QuizAttempt }>(`/api/quizzes/${id}`),
};

export const kanjiApi = {
  list: (params?: { category?: string; level?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category && params.category !== "all") {
      sp.set("category", params.category);
    }
    if (params?.level) {
      sp.set("level", params.level);
    }
    const qs = sp.toString();
    return apiFetch<{
      items: KanjiWithStat[];
      categories: KanjiCategorySummary[];
    }>(`/api/kanji${qs ? `?${qs}` : ""}`);
  },
  recordWritingPractice: (kanjiId: number, payload: { mistakes: number }) =>
    apiFetch<{ writing_progress: KanjiWritingProgress }>(
      `/api/kanji/${kanjiId}/writing-practice`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  generateQuiz: (payload: GenerateKanjiQuizRequest) =>
    apiFetch<GeneratedKanjiQuizResponse>("/api/kanji/quizzes/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  submitQuiz: (payload: SubmitKanjiQuizRequest) =>
    apiFetch<{ attempt: QuizAttempt }>("/api/kanji/quizzes/submit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const statsApi = {
  overview: () => apiFetch<OverviewStatsResponse>("/api/stats/overview"),
};
