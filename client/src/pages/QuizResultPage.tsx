import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flame,
  Home,
  Hourglass,
  Loader2,
  MinusCircle,
  PlayCircle,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  DirectionBadge,
  ModeBadge,
  N5PassBadge,
  ScoreBadge,
  ScriptBadge,
} from "@/components/kana/KanaBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, kanjiApi, quizApi } from "@/lib/api";
import {
  formatDateTimeID,
  formatDirectionLabel,
  formatDuration,
  formatKanjiCategoryLabel,
  formatReadingTypeLabel,
  formatTimerModeLabel,
} from "@/lib/kanaMeta";
import {
  saveActiveKanjiSession,
  saveActiveQuizSession,
} from "@/lib/quizSession";
import { isSpeechSupported, speakJapanese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import type {
  KanjiQuestionType,
  KanjiQuizAnswer,
  QuizAttempt,
  QuizDirection,
} from "@/types/api";

function computeScaledTimeLimit(
  attempt: QuizAttempt,
  targetQuestions: number
): number {
  if (attempt.timer_mode !== "countdown" || attempt.time_limit_seconds <= 0) {
    return 0;
  }
  const perQuestion =
    attempt.total_questions > 0
      ? attempt.time_limit_seconds / attempt.total_questions
      : 30;
  return Math.min(7200, Math.max(30, Math.round(perQuestion * targetQuestions)));
}

function getKanjiAnswerAudioText(ans: KanjiQuizAnswer): string {
  if (
    ans.question_type === "vocab_reading" ||
    ans.question_type === "kanji_to_reading"
  ) {
    return ans.expected_answer;
  }
  return (
    ans.kanji?.quiz_kunyomi ||
    ans.kanji?.quiz_onyomi ||
    ans.kanji?.character ||
    ans.prompt_text
  );
}

export function QuizResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [loadedId, setLoadedId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong" | "correct">(
    "all"
  );
  const [retryingWrong, setRetryingWrong] = useState(false);

  const speechAvailable = useMemo(() => isSpeechSupported(), []);
  const loading = Boolean(id) && loadedId !== id;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    quizApi
      .getAttempt(id)
      .then((res) => {
        if (!cancelled) {
          setAttempt(res.attempt);
          setError(null);
          setLoadedId(id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Gagal memuat hasil ujian."
          );
          setLoadedId(id);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const isKanjiAttempt = Boolean(
    attempt &&
      (attempt.subject === "kanji" || (attempt.kanji_answers?.length ?? 0) > 0)
  );

  const kanaAnswers = useMemo(() => attempt?.answers ?? [], [attempt]);
  const kanjiAnswers = useMemo(() => attempt?.kanji_answers ?? [], [attempt]);

  const wrongKanaIds = useMemo(() => {
    const ids = kanaAnswers.filter((a) => !a.is_correct).map((a) => a.kana_id);
    return Array.from(new Set(ids));
  }, [kanaAnswers]);

  const wrongKanjiIds = useMemo(() => {
    const ids = kanjiAnswers
      .filter((a) => !a.is_correct)
      .map((a) => a.kanji_id);
    return Array.from(new Set(ids));
  }, [kanjiAnswers]);

  const filteredKanaAnswers = useMemo(() => {
    if (reviewFilter === "wrong") return kanaAnswers.filter((a) => !a.is_correct);
    if (reviewFilter === "correct")
      return kanaAnswers.filter((a) => a.is_correct);
    return kanaAnswers;
  }, [kanaAnswers, reviewFilter]);

  const filteredKanjiAnswers = useMemo(() => {
    if (reviewFilter === "wrong")
      return kanjiAnswers.filter((a) => !a.is_correct);
    if (reviewFilter === "correct")
      return kanjiAnswers.filter((a) => a.is_correct);
    return kanjiAnswers;
  }, [kanjiAnswers, reviewFilter]);

  const handleRetryWrong = async () => {
    if (!attempt) return;
    setRetryingWrong(true);
    try {
      if (isKanjiAttempt) {
        if (wrongKanjiIds.length === 0) return;
        const retryQuestionEstimate =
          attempt.direction === "vocab_reading"
            ? wrongKanjiIds.length * 3
            : wrongKanjiIds.length;
        const limitSecs = computeScaledTimeLimit(
          attempt,
          retryQuestionEstimate
        );
        const generated = await kanjiApi.generateQuiz({
          category: attempt.kanji_category || "nature",
          question_type: (attempt.direction as KanjiQuestionType) || "mixed",
          weakness_drill: true,
          kanji_ids: wrongKanjiIds,
          timer_mode: attempt.timer_mode,
          time_limit_seconds: limitSecs,
        });
        saveActiveKanjiSession(
          generated,
          generated.timer_mode ?? attempt.timer_mode,
          generated.time_limit_seconds ?? limitSecs
        );
        navigate("/quiz/session");
        return;
      }

      if (wrongKanaIds.length === 0) return;
      const limitSecs = computeScaledTimeLimit(attempt, wrongKanaIds.length);
      const generated = await quizApi.generate({
        script_filter:
          attempt.script_filter === "kanji" ? "mixed" : attempt.script_filter,
        quiz_mode: attempt.quiz_mode,
        direction: attempt.direction as QuizDirection,
        weakness_drill: true,
        kana_ids: wrongKanaIds,
        timer_mode: attempt.timer_mode,
        time_limit_seconds: limitSecs,
      });
      saveActiveQuizSession(
        generated,
        generated.timer_mode ?? attempt.timer_mode,
        generated.time_limit_seconds ?? limitSecs
      );
      navigate("/quiz/session");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal membuat sesi latihan ulang."
      );
    } finally {
      setRetryingWrong(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <Card className="mx-auto max-w-lg border-destructive/30">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {error ?? "Hasil ujian tidak ditemukan."}
          </p>
          <Button asChild variant="outline">
            <Link to="/">Kembali ke Beranda</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const scoreVerdict =
    attempt.score_percent >= 90
      ? "Luar Biasa! Siap Melangkah ke Level N5!"
      : attempt.score_percent >= 80
        ? "Lulus Standar JLPT N5 — Pertahankan!"
        : attempt.score_percent >= 60
          ? "Cukup Baik, Sedikit Lagi Capai Target 80%!"
          : "Jangan Menyerah, Latih Ulang Bagian yang Salah!";

  const wrongRetryCount = isKanjiAttempt
    ? wrongKanjiIds.length
    : wrongKanaIds.length;
  const totalItemCount = isKanjiAttempt
    ? kanjiAnswers.length
    : kanaAnswers.length;
  const filteredItemCount = isKanjiAttempt
    ? filteredKanjiAnswers.length
    : filteredKanaAnswers.length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Kartu Ringkasan Skor */}
      <Card className="overflow-hidden border-border/80">
        <CardHeader className="border-b border-border/60 bg-muted/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <ScriptBadge script={attempt.script_filter} />
              {isKanjiAttempt ? (
                <Badge variant="outline">
                  {formatKanjiCategoryLabel(attempt.kanji_category || "nature")}
                </Badge>
              ) : (
                <ModeBadge mode={attempt.quiz_mode} />
              )}
              <DirectionBadge direction={attempt.direction} />
              <Badge variant="outline" className="gap-1 font-normal">
                {attempt.timer_mode === "countdown" ? (
                  <Hourglass className="size-3" />
                ) : (
                  <Clock className="size-3" />
                )}
                {formatTimerModeLabel(attempt.timer_mode || "countup")}
                {attempt.timer_mode === "countdown" &&
                  attempt.time_limit_seconds > 0 &&
                  ` (${formatDuration(attempt.time_limit_seconds)})`}
              </Badge>
              {attempt.is_weakness_drill && (
                <Badge variant="secondary">Latih Ulang</Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground">
              {formatDateTimeID(attempt.created_at)}
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Hasil Ujian Selesai
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-5xl font-bold tracking-tight">
                  {attempt.score_percent}%
                </span>
                <ScoreBadge score={attempt.score_percent} />
                <N5PassBadge score={attempt.score_percent} />
              </div>
              <p className="text-base font-medium">{scoreVerdict}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-center">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Benar
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                  {attempt.correct_count}
                </p>
              </div>
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-center">
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Salah
                </p>
                <p className="mt-1 text-2xl font-bold text-rose-700 dark:text-rose-300">
                  {attempt.wrong_count}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-center">
                <p className="text-xs text-muted-foreground">Kosong</p>
                <p className="mt-1 text-2xl font-bold">
                  {attempt.unanswered_count}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-center">
                <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3" />
                  Durasi
                </p>
                <p className="mt-1 font-mono text-xl font-bold">
                  {formatDuration(attempt.duration_seconds)}
                </p>
              </div>
            </div>
          </div>

          <Progress value={attempt.score_percent} className="h-2.5" />

          <div className="flex flex-wrap gap-3 pt-1">
            {wrongRetryCount > 0 && (
              <Button
                onClick={() => void handleRetryWrong()}
                disabled={retryingWrong}
                className="bg-[#C84B31] text-white hover:bg-[#B23E26] dark:bg-[#E56B55] dark:text-black dark:hover:bg-[#d85c45]"
              >
                {retryingWrong ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Flame className="size-4" />
                )}
                {isKanjiAttempt
                  ? `Latih Ulang Kanji yang Salah (${wrongRetryCount})`
                  : `Latih Ulang Huruf yang Salah (${wrongRetryCount})`}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() =>
                navigate(`/quiz/setup?subject=${isKanjiAttempt ? "kanji" : "kana"}`)
              }
            >
              <PlayCircle className="size-4" />
              Ujian Baru
            </Button>
            <Button variant="ghost" onClick={() => navigate("/")}>
              <Home className="size-4" />
              Ke Beranda
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Pembahasan Detail Per Soal */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Pembahasan Jawaban</CardTitle>
            <CardDescription>
              {isKanjiAttempt
                ? "Tinjau arti, bacaan Kana & Romaji, serta audio pelafalan untuk memperkuat ingatan JLPT N5."
                : "Periksa huruf yang masih tertukar agar hafalan semakin kuat."}
            </CardDescription>
          </div>

          <Tabs
            value={reviewFilter}
            onValueChange={(v) =>
              setReviewFilter(v as "all" | "wrong" | "correct")
            }
          >
            <TabsList>
              <TabsTrigger value="all">Semua ({totalItemCount})</TabsTrigger>
              <TabsTrigger value="wrong">
                Salah ({attempt.wrong_count + attempt.unanswered_count})
              </TabsTrigger>
              <TabsTrigger value="correct">
                Benar ({attempt.correct_count})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="space-y-3">
          {filteredItemCount === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              Tidak ada soal pada kategori ini.
            </div>
          ) : isKanjiAttempt ? (
            filteredKanjiAnswers.map((ans) => {
              const audioText = getKanjiAnswerAudioText(ans);
              return (
                <div
                  key={ans.id}
                  className={cn(
                    "flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center",
                    ans.is_correct
                      ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                      : "border-rose-500/30 bg-rose-500/[0.04]"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-xs font-bold text-muted-foreground">
                      #{ans.question_number}
                    </div>
                    <div className="font-jp flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-3xl font-medium">
                      {ans.kanji?.character ?? ans.prompt_text}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-[11px]">
                          {formatDirectionLabel(ans.question_type)}
                        </Badge>
                        {ans.question_type === "kanji_to_reading" &&
                          ans.reading_type && (
                            <Badge variant="secondary" className="text-[11px]">
                              {formatReadingTypeLabel(ans.reading_type)}
                            </Badge>
                          )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={!speechAvailable || !audioText}
                          onClick={() => speakJapanese(audioText)}
                          aria-label={`Dengar pelafalan ${ans.prompt_text}`}
                        >
                          <Volume2 className="size-3.5" />
                        </Button>
                      </div>

                      <p className="text-sm font-semibold">
                        <span className="font-jp">{ans.prompt_text}</span>
                        {ans.prompt_hint && (
                          <span className="ml-1.5 font-normal text-muted-foreground">
                            — {ans.prompt_hint}
                          </span>
                        )}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        Arti Kanji:{" "}
                        <span className="font-medium text-foreground">
                          {ans.kanji?.meaning_id}
                        </span>
                        {ans.expected_romaji && (
                          <>
                            {" "}
                            · Romaji:{" "}
                            <span className="font-mono font-medium text-foreground">
                              {ans.expected_romaji}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                    <div className="text-sm">
                      <p className="text-xs text-muted-foreground">
                        Jawaban Kamu
                      </p>
                      {!ans.is_answered ? (
                        <p className="italic text-muted-foreground">
                          Tidak dijawab
                        </p>
                      ) : (
                        <p
                          className={cn(
                            "font-semibold",
                            ans.question_type !== "kanji_to_meaning" &&
                              "font-jp text-lg",
                            ans.is_correct
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-rose-700 dark:text-rose-300"
                          )}
                        >
                          {ans.user_answer}
                        </p>
                      )}
                    </div>

                    {!ans.is_correct && (
                      <div className="text-sm">
                        <p className="text-xs text-muted-foreground">
                          Jawaban Benar
                        </p>
                        <p
                          className={cn(
                            "font-semibold text-emerald-700 dark:text-emerald-300",
                            ans.question_type !== "kanji_to_meaning" &&
                              "font-jp text-lg"
                          )}
                        >
                          {ans.expected_answer}
                        </p>
                      </div>
                    )}

                    {ans.is_correct ? (
                      <Badge className="gap-1 bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/15 dark:bg-emerald-500/20 dark:text-emerald-300">
                        <CheckCircle2 className="size-3.5" />
                        Benar
                      </Badge>
                    ) : ans.is_answered ? (
                      <Badge className="gap-1 bg-rose-600/15 text-rose-700 hover:bg-rose-600/15 dark:bg-rose-500/20 dark:text-rose-300">
                        <XCircle className="size-3.5" />
                        Salah
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 text-muted-foreground"
                      >
                        <MinusCircle className="size-3.5" />
                        Kosong
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            filteredKanaAnswers.map((ans) => (
              <div
                key={ans.id}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center",
                  ans.is_correct
                    ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                    : "border-rose-500/30 bg-rose-500/[0.04]"
                )}
              >
                <div className="flex items-center gap-4">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-xs font-bold text-muted-foreground">
                    #{ans.question_number}
                  </div>
                  <div className="font-jp flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-3xl font-medium">
                    {ans.kana?.character ?? ans.prompt_text}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold">
                        {ans.kana?.romaji ?? ans.expected_answer}
                      </span>
                      <ScriptBadge script={ans.prompt_script} />
                    </div>
                    {ans.kana?.alt_romaji && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Alternatif ketik:{" "}
                        <span className="font-mono">{ans.kana.alt_romaji}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                  <div className="text-sm">
                    <p className="text-xs text-muted-foreground">
                      Jawaban Kamu
                    </p>
                    {!ans.is_answered ? (
                      <p className="italic text-muted-foreground">
                        Tidak dijawab
                      </p>
                    ) : (
                      <p
                        className={cn(
                          "font-semibold",
                          ans.prompt_script &&
                            attempt.direction === "romaji_to_kana" &&
                            "font-jp text-lg",
                          ans.is_correct
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        )}
                      >
                        {ans.user_answer}
                      </p>
                    )}
                  </div>

                  {!ans.is_correct && (
                    <div className="text-sm">
                      <p className="text-xs text-muted-foreground">
                        Jawaban Benar
                      </p>
                      <p
                        className={cn(
                          "font-semibold text-emerald-700 dark:text-emerald-300",
                          attempt.direction === "romaji_to_kana" &&
                            "font-jp text-lg"
                        )}
                      >
                        {ans.expected_answer}
                      </p>
                    </div>
                  )}

                  {ans.is_correct ? (
                    <Badge className="gap-1 bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/15 dark:bg-emerald-500/20 dark:text-emerald-300">
                      <CheckCircle2 className="size-3.5" />
                      Benar
                    </Badge>
                  ) : ans.is_answered ? (
                    <Badge className="gap-1 bg-rose-600/15 text-rose-700 hover:bg-rose-600/15 dark:bg-rose-500/20 dark:text-rose-300">
                      <XCircle className="size-3.5" />
                      Salah
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="gap-1 text-muted-foreground"
                    >
                      <MinusCircle className="size-3.5" />
                      Kosong
                    </Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
