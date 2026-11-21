import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hourglass,
  Loader2,
  Send,
} from "lucide-react";
import {
  DirectionBadge,
  ModeBadge,
  ScriptBadge,
} from "@/components/kana/KanaBadges";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ApiError, kanjiApi, quizApi } from "@/lib/api";
import {
  formatDirectionLabel,
  formatDuration,
  formatKanjiCategoryLabel,
  formatReadingTypeLabel,
} from "@/lib/kanaMeta";
import {
  clearActiveQuizSession,
  loadActiveQuizSession,
  updateActiveQuizAnswers,
  type StoredQuizSession,
} from "@/lib/quizSession";
import { cn } from "@/lib/utils";
import type { KanjiQuestionDTO } from "@/types/api";

function getKanjiInstruction(q: KanjiQuestionDTO): string {
  switch (q.question_type) {
    case "kanji_to_meaning":
      return "Pilih arti Bahasa Indonesia yang tepat untuk Kanji ini";
    case "meaning_to_kanji":
      return "Pilih karakter Kanji yang sesuai dengan arti ini";
    case "kanji_to_reading":
      return q.reading_type === "onyomi"
        ? "Pilih bacaan On'yomi (Katakana) yang tepat untuk Kanji ini"
        : "Pilih bacaan Kun'yomi (Hiragana) yang tepat untuk Kanji ini";
    case "vocab_reading":
      return "Pilih bacaan Hiragana yang tepat untuk kosakata JLPT N5 ini";
  }
}

export function QuizSessionPage() {
  const navigate = useNavigate();
  const [session] = useState<StoredQuizSession | null>(() =>
    loadActiveQuizSession()
  );
  const [answers, setAnswers] = useState<Record<number, string>>(
    () => session?.answers ?? {}
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    session
      ? Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000))
      : 0
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const typingInputRef = useRef<HTMLInputElement | null>(null);
  const answersRef = useRef(answers);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Stopwatch maju atau pelacak waktu untuk timer mundur berdasarkan startedAt.
  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - session.startedAt) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  const isTypingMode =
    session?.subject === "kana" && session.quiz.quiz_mode === "typing";

  useEffect(() => {
    if (isTypingMode) {
      typingInputRef.current?.focus();
    }
  }, [currentIndex, isTypingMode]);

  const handleSubmitExam = useCallback(
    async (isAutoTimeout = false) => {
      if (!session) return;
      setSubmitError(null);
      setSubmitting(true);
      try {
        const rawDuration = Math.max(
          1,
          Math.floor((Date.now() - session.startedAt) / 1000)
        );
        const duration =
          isAutoTimeout &&
          session.timerMode === "countdown" &&
          session.timeLimitSeconds > 0
            ? Math.min(rawDuration, session.timeLimitSeconds)
            : rawDuration;
        const latestAnswers = answersRef.current;

        if (session.subject === "kanji") {
          const res = await kanjiApi.submitQuiz({
            category: session.quiz.category,
            question_type: session.quiz.question_type,
            is_weakness_drill: session.quiz.is_weakness_drill,
            timer_mode: session.timerMode,
            time_limit_seconds: session.timeLimitSeconds,
            duration_seconds: duration,
            answers: session.quiz.questions.map((q) => ({
              question_number: q.question_number,
              kanji_id: q.kanji_id,
              vocab_example_id: q.vocab_example_id,
              question_type: q.question_type,
              reading_type: q.reading_type,
              options: q.options,
              user_answer: latestAnswers[q.question_number] ?? "",
            })),
          });
          clearActiveQuizSession();
          navigate(`/results/${res.attempt.id}`, { replace: true });
          return;
        }

        const res = await quizApi.submit({
          script_filter: session.quiz.script_filter,
          quiz_mode: session.quiz.quiz_mode,
          direction: session.quiz.direction,
          is_weakness_drill: session.quiz.is_weakness_drill,
          row_groups: session.quiz.row_groups ?? [],
          timer_mode: session.timerMode,
          time_limit_seconds: session.timeLimitSeconds,
          duration_seconds: duration,
          answers: session.quiz.questions.map((q) => ({
            question_number: q.question_number,
            kana_id: q.kana_id,
            options: q.options,
            user_answer: latestAnswers[q.question_number] ?? "",
          })),
        });

        clearActiveQuizSession();
        navigate(`/results/${res.attempt.id}`, { replace: true });
      } catch (err) {
        setSubmitError(
          err instanceof ApiError
            ? err.message
            : "Gagal mengumpulkan ujian. Coba lagi."
        );
        setConfirmOpen(false);
      } finally {
        setSubmitting(false);
      }
    },
    [navigate, session]
  );

  const isCountdown =
    session?.timerMode === "countdown" && session.timeLimitSeconds > 0;
  const remainingSeconds = isCountdown
    ? Math.max(0, session.timeLimitSeconds - elapsedSeconds)
    : 0;

  useEffect(() => {
    if (!session || !isCountdown || remainingSeconds > 0) return;
    if (autoSubmittedRef.current || submitting) return;
    autoSubmittedRef.current = true;
    setConfirmOpen(false);
    void handleSubmitExam(true);
  }, [session, isCountdown, remainingSeconds, submitting, handleSubmitExam]);

  const totalQuestions = session?.quiz.questions.length ?? 0;
  const currentQuestion = session?.quiz.questions[currentIndex];
  const isMultipleChoice =
    session?.subject === "kanji" || session?.quiz.quiz_mode === "multiple_choice";

  const handleAnswerChange = (questionNumber: number, value: string) => {
    setAnswers((prev) => {
      const next = { ...prev, [questionNumber]: value };
      updateActiveQuizAnswers(next);
      return next;
    });
  };

  // Pintasan keyboard untuk mode Pilihan Ganda (tombol 1-4 dan panah kiri/kanan).
  useEffect(() => {
    if (!session || !currentQuestion || confirmOpen || submitting) return;
    if (!isMultipleChoice) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = currentQuestion.options?.[idx];
        if (opt !== undefined) {
          e.preventDefault();
          handleAnswerChange(currentQuestion.question_number, opt);
        }
        return;
      }
      if (e.key === "ArrowLeft" && currentIndex > 0) {
        e.preventDefault();
        setCurrentIndex((i) => i - 1);
      } else if (e.key === "ArrowRight" && currentIndex < totalQuestions - 1) {
        e.preventDefault();
        setCurrentIndex((i) => i + 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    session,
    isMultipleChoice,
    currentQuestion,
    currentIndex,
    totalQuestions,
    confirmOpen,
    submitting,
  ]);

  if (!session || !currentQuestion) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card>
          <CardHeader className="text-center">
            <CardTitle>Tidak Ada Sesi Ujian Aktif</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 text-center">
            <p className="text-sm text-muted-foreground">
              Mulai ujian baru terlebih dahulu dari halaman pengaturan ujian.
            </p>
            <Button onClick={() => navigate("/quiz/setup")}>Atur Ujian Baru</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const questions = session.quiz.questions;
  const answeredCount = questions.filter(
    (q) => (answers[q.question_number] ?? "").trim().length > 0
  ).length;
  const unansweredCount = totalQuestions - answeredCount;
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const currentAnswer = answers[currentQuestion.question_number] ?? "";
  const isCountdownUrgent = isCountdown && remainingSeconds <= 15;
  const isCountdownWarning =
    isCountdown &&
    !isCountdownUrgent &&
    remainingSeconds <= Math.min(60, Math.floor(session.timeLimitSeconds * 0.25));

  const renderKanjiPrompt = (q: KanjiQuestionDTO) => (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border/60 bg-background/60 px-6 py-10 text-center">
      <p className="mb-3 text-xs font-medium tracking-wider text-muted-foreground uppercase">
        {getKanjiInstruction(q)}
      </p>
      {q.question_type === "meaning_to_kanji" ? (
        <span className="select-none text-3xl font-bold tracking-tight sm:text-5xl">
          {q.prompt_text}
        </span>
      ) : q.question_type === "vocab_reading" ? (
        <>
          <span className="font-jp select-none text-5xl leading-none font-medium sm:text-6xl">
            {q.prompt_text}
          </span>
          {q.prompt_hint && (
            <p className="mt-4 text-sm text-muted-foreground">
              Arti kata:{" "}
              <span className="font-semibold text-foreground">
                {q.prompt_hint}
              </span>
            </p>
          )}
        </>
      ) : (
        <span className="font-jp select-none text-7xl leading-none font-medium sm:text-8xl">
          {q.prompt_text}
        </span>
      )}
    </div>
  );

  const renderKanjiQuestionHeaderRight = (q: KanjiQuestionDTO) => {
    if (q.question_type === "kanji_to_reading") {
      return (
        <Badge
          variant="secondary"
          className={cn(
            q.reading_type === "onyomi"
              ? "border border-[#C84B31]/25 bg-[#C84B31]/10 text-[#C84B31] dark:text-[#E56B55]"
              : "border border-primary/20 bg-primary/10 text-primary"
          )}
        >
          Bacaan {formatReadingTypeLabel(q.reading_type)}
        </Badge>
      );
    }
    if (q.question_type === "vocab_reading") {
      return (
        <Badge
          variant="secondary"
          className="border border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300"
        >
          Format JLPT N5 · Kosakata
        </Badge>
      );
    }
    return (
      <Badge variant="outline">
        {formatDirectionLabel(q.question_type)}
      </Badge>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header Status Ujian */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {session.subject === "kanji" ? (
              <>
                <ScriptBadge script="kanji" />
                <Badge variant="outline">
                  {formatKanjiCategoryLabel(session.quiz.category)}
                </Badge>
                <DirectionBadge direction={session.quiz.question_type} />
                {session.quiz.is_weakness_drill && (
                  <Badge variant="secondary">Latih Ulang Kanji</Badge>
                )}
              </>
            ) : (
              <>
                <ScriptBadge script={session.quiz.script_filter} />
                <ModeBadge mode={session.quiz.quiz_mode} />
                <DirectionBadge direction={session.quiz.direction} />
                {session.quiz.is_weakness_drill && (
                  <Badge variant="secondary">Latih Ulang Huruf Salah</Badge>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
              <CheckCircle2 className="size-4 text-primary" />
              Terjawab {answeredCount}/{totalQuestions}
            </span>

            {isCountdown ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono font-semibold",
                  isCountdownUrgent
                    ? "animate-pulse border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : isCountdownWarning
                      ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : "border-border bg-muted/40 text-foreground"
                )}
                title="Timer mundur simulasi JLPT"
              >
                <Hourglass className="size-3.5" />
                {formatDuration(remainingSeconds)}
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 font-mono font-semibold"
                title="Timer maju (tanpa batas waktu)"
              >
                <Clock className="size-4 text-muted-foreground" />
                {formatDuration(elapsedSeconds)}
              </span>
            )}
          </div>
        </div>
        <Progress value={progressPercent} className="mt-3 h-2" />
      </div>

      {submitError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kartu Soal Utama */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-4">
            <span className="text-sm font-semibold text-muted-foreground">
              Soal {currentQuestion.question_number} dari {totalQuestions}
            </span>
            {session.subject === "kanji" ? (
              renderKanjiQuestionHeaderRight(
                session.quiz.questions[currentIndex]
              )
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Jenis aksara:
                </span>
                <ScriptBadge
                  script={session.quiz.questions[currentIndex].prompt_script}
                />
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-8 pt-8 pb-6">
            {session.subject === "kanji" ? (
              renderKanjiPrompt(session.quiz.questions[currentIndex])
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border/60 bg-background/60 px-6 py-10 text-center">
                <p className="mb-3 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {session.quiz.direction === "kana_to_romaji"
                    ? "Tebak bacaan romaji dari huruf ini"
                    : `Pilih huruf ${
                        session.quiz.questions[currentIndex].prompt_script ===
                        "hiragana"
                          ? "Hiragana"
                          : "Katakana"
                      } yang sesuai`}
                </p>
                {session.quiz.direction === "kana_to_romaji" ? (
                  <span className="font-jp select-none text-7xl leading-none font-medium sm:text-8xl">
                    {session.quiz.questions[currentIndex].prompt_text}
                  </span>
                ) : (
                  <span className="select-none text-5xl font-bold tracking-tight sm:text-6xl">
                    {session.quiz.questions[currentIndex].prompt_text}
                  </span>
                )}
              </div>
            )}

            {/* Area Jawaban */}
            {isMultipleChoice ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {(currentQuestion.options ?? []).map((opt, idx) => {
                    const selected = currentAnswer === opt;
                    const optionClass =
                      session.subject === "kanji"
                        ? session.quiz.questions[currentIndex].question_type ===
                          "meaning_to_kanji"
                          ? "font-jp text-4xl font-medium"
                          : session.quiz.questions[currentIndex]
                                .question_type === "kanji_to_meaning"
                            ? "text-base font-semibold sm:text-lg"
                            : "font-jp text-2xl font-medium sm:text-3xl"
                        : session.quiz.direction === "romaji_to_kana"
                          ? "font-jp text-4xl font-medium"
                          : "text-xl font-bold tracking-wide";

                    return (
                      <button
                        key={`${currentQuestion.question_number}-${opt}`}
                        type="button"
                        onClick={() =>
                          handleAnswerChange(
                            currentQuestion.question_number,
                            opt
                          )
                        }
                        className={cn(
                          "group relative flex min-h-20 items-center justify-center rounded-xl border px-4 py-4 text-center transition-all",
                          selected
                            ? "border-primary bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/30"
                            : "border-border bg-background hover:border-primary/50 hover:bg-muted/50"
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-2.5 left-3 rounded border px-1.5 py-0.5 text-[11px] font-mono",
                            selected
                              ? "border-primary-foreground/30 bg-primary-foreground/15 text-primary-foreground"
                              : "border-border text-muted-foreground"
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span className={optionClass}>{opt}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  Tips: Gunakan tombol angka 1–4 untuk memilih, panah kiri/kanan
                  untuk berpindah soal.
                </p>
              </div>
            ) : (
              <div className="mx-auto max-w-sm space-y-2.5 text-center">
                <Input
                  ref={typingInputRef}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Ketik romaji (mis. a, shi, tsu)"
                  value={currentAnswer}
                  onChange={(e) =>
                    handleAnswerChange(
                      currentQuestion.question_number,
                      e.target.value
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (currentIndex < totalQuestions - 1) {
                        setCurrentIndex((i) => i + 1);
                      } else {
                        setConfirmOpen(true);
                      }
                    }
                  }}
                  className="h-14 text-center text-xl font-semibold tracking-wide"
                />
                <p className="text-xs text-muted-foreground">
                  Tekan{" "}
                  <kbd className="rounded border px-1.5 py-0.5 text-[11px]">
                    Enter
                  </kbd>{" "}
                  untuk lanjut. Menerima variasi seperti{" "}
                  <span className="font-mono">shi/si</span>,{" "}
                  <span className="font-mono">chi/ti</span>,{" "}
                  <span className="font-mono">tsu/tu</span>.
                </p>
              </div>
            )}

            {/* Tombol Navigasi Bawah */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
              <Button
                type="button"
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="size-4" />
                Sebelumnya
              </Button>

              <div className="flex items-center gap-2.5">
                {currentIndex < totalQuestions - 1 ? (
                  <Button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))
                    }
                  >
                    Berikutnya
                    <ChevronRight className="size-4" />
                  </Button>
                ) : (
                  <Button type="button" onClick={() => setConfirmOpen(true)}>
                    <Send className="size-4" />
                    Kumpulkan Ujian
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Panel Navigasi Nomor Soal */}
        <Card className="h-fit lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Navigasi Nomor Soal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isActive = idx === currentIndex;
                const isAnswered =
                  (answers[q.question_number] ?? "").trim().length > 0;
                return (
                  <button
                    key={q.question_number}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={cn(
                      "flex h-10 items-center justify-center rounded-lg border text-sm font-medium transition-all",
                      isActive &&
                        "ring-2 ring-primary ring-offset-2 ring-offset-background font-bold",
                      isAnswered
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    )}
                  >
                    {q.question_number}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded border border-primary/40 bg-primary/15" />
                Sudah dijawab ({answeredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded border border-border bg-background" />
                Belum dijawab ({unansweredCount})
              </span>
            </div>

            <Button
              type="button"
              className="w-full"
              variant={unansweredCount === 0 ? "default" : "outline"}
              onClick={() => setConfirmOpen(true)}
            >
              <Send className="size-4" />
              Kumpulkan Ujian
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Dialog Konfirmasi Submit */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kumpulkan Ujian Sekarang?</AlertDialogTitle>
            <AlertDialogDescription>
              {unansweredCount === 0
                ? `Semua ${totalQuestions} soal sudah kamu jawab. Setelah dikumpulkan, nilai dan pembahasan lengkap akan langsung ditampilkan.`
                : `Kamu baru menjawab ${answeredCount} dari ${totalQuestions} soal. Masih ada ${unansweredCount} soal yang kosong dan akan dihitung belum terjawab.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>
              Periksa Lagi
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={(e) => {
                e.preventDefault();
                void handleSubmitExam(false);
              }}
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Kumpulkan Sekarang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
