import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  Check,
  Clock,
  Flame,
  Hourglass,
  Keyboard,
  Languages,
  ListChecks,
  Loader2,
  Mountain,
  Play,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, kanjiApi, quizApi, statsApi } from "@/lib/api";
import {
  ALL_ROW_GROUPS,
  formatDuration,
  ROW_GROUP_OPTIONS,
} from "@/lib/kanaMeta";
import {
  saveActiveKanjiSession,
  saveActiveQuizSession,
} from "@/lib/quizSession";
import { cn } from "@/lib/utils";
import type {
  KanjiCategorySummary,
  KanjiQuestionType,
  QuizDirection,
  QuizMode,
  QuizSubject,
  RowGroup,
  ScriptFilter,
  TimerMode,
} from "@/types/api";

const KANA_QUESTION_COUNTS = [
  { value: 10, label: "10 Soal" },
  { value: 20, label: "20 Soal" },
  { value: 30, label: "30 Soal" },
  { value: 0, label: "Semua" },
];

const KANJI_QUESTION_COUNTS = [
  { value: 10, label: "10 Soal" },
  { value: 15, label: "15 Soal" },
  { value: 20, label: "20 Soal" },
  { value: 30, label: "30 Soal" },
  { value: 0, label: "Semua" },
];

const COUNTDOWN_PACE_OPTIONS = [
  { secondsPerQuestion: 15, label: "15 dtk/soal", desc: "Cepat" },
  { secondsPerQuestion: 30, label: "30 dtk/soal", desc: "Standar N5" },
  { secondsPerQuestion: 45, label: "45 dtk/soal", desc: "Santai" },
];

const KANJI_QUESTION_TYPE_OPTIONS: {
  id: KanjiQuestionType;
  label: string;
  example: string;
}[] = [
  {
    id: "mixed",
    label: "Campuran N5",
    example: "Acak semua 4 tipe soal JLPT N5",
  },
  {
    id: "kanji_to_meaning",
    label: "Kanji → Arti",
    example: "Lihat 山, pilih Gunung",
  },
  {
    id: "meaning_to_kanji",
    label: "Arti → Kanji",
    example: "Lihat Gunung, pilih 山",
  },
  {
    id: "kanji_to_reading",
    label: "Kanji → Bacaan",
    example: "Kun'yomi (ひらがな) & On'yomi (カタカナ)",
  },
  {
    id: "vocab_reading",
    label: "Bacaan Kosakata N5",
    example: "Format JLPT: 天気 → てんき",
  },
];

export function QuizSetupPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialSubject: QuizSubject =
    searchParams.get("subject") === "kanji" ? "kanji" : "kana";
  const initialDrill = searchParams.get("drill") === "weakness";
  const initialScriptParam = searchParams.get("script");
  const initialScript: ScriptFilter =
    initialScriptParam === "hiragana" ||
    initialScriptParam === "katakana" ||
    initialScriptParam === "mixed"
      ? initialScriptParam
      : initialDrill
        ? "mixed"
        : "hiragana";

  const initialCategory = searchParams.get("category") || "nature";
  const initialKanjiTypeParam = searchParams.get("type");
  const initialKanjiType: KanjiQuestionType =
    initialKanjiTypeParam === "kanji_to_meaning" ||
    initialKanjiTypeParam === "meaning_to_kanji" ||
    initialKanjiTypeParam === "kanji_to_reading" ||
    initialKanjiTypeParam === "vocab_reading" ||
    initialKanjiTypeParam === "mixed"
      ? initialKanjiTypeParam
      : "mixed";

  const initialRows = useMemo<RowGroup[]>(() => {
    const rowParam = searchParams.get("row");
    if (!rowParam) return ALL_ROW_GROUPS;
    const valid = rowParam
      .split(",")
      .map((s) => s.trim())
      .filter((s): s is RowGroup => ALL_ROW_GROUPS.includes(s as RowGroup));
    return valid.length > 0 ? valid : ALL_ROW_GROUPS;
  }, [searchParams]);

  const [subject, setSubject] = useState<QuizSubject>(initialSubject);
  const [drillType, setDrillType] = useState<"regular" | "weakness">(
    initialDrill ? "weakness" : "regular"
  );

  // Kana state
  const [scriptFilter, setScriptFilter] = useState<ScriptFilter>(initialScript);
  const [quizMode, setQuizMode] = useState<QuizMode>("multiple_choice");
  const [direction, setDirection] = useState<QuizDirection>("kana_to_romaji");
  const [selectedRows, setSelectedRows] = useState<RowGroup[]>(initialRows);
  const [kanaQuestionCount, setKanaQuestionCount] = useState<number>(
    searchParams.get("row") ? 0 : 20
  );

  // Kanji N5 state
  const [kanjiCategories, setKanjiCategories] = useState<KanjiCategorySummary[]>([
    { id: "nature", label_id: "Alam", jlpt_level: "N5", count: 15 },
  ]);
  const [kanjiCategory, setKanjiCategory] = useState<string>(initialCategory);
  const [kanjiQuestionType, setKanjiQuestionType] =
    useState<KanjiQuestionType>(initialKanjiType);
  const [kanjiQuestionCount, setKanjiQuestionCount] = useState<number>(15);
  const [weakCounts, setWeakCounts] = useState({ kana: 0, kanji: 0 });

  // Shared Timer state
  const [timerMode, setTimerMode] = useState<TimerMode>("countup");
  const [secondsPerQuestion, setSecondsPerQuestion] = useState<number>(30);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([kanjiApi.list(), statsApi.overview()]).then(
      ([kanjiRes, statsRes]) => {
        if (cancelled) return;
        if (kanjiRes.status === "fulfilled" && kanjiRes.value.categories.length > 0) {
          setKanjiCategories(kanjiRes.value.categories);
        }
        if (statsRes.status === "fulfilled") {
          setWeakCounts({
            kana: statsRes.value.total_weak_kana_count,
            kanji: statsRes.value.total_weak_kanji_count,
          });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const isWeakness = drillType === "weakness";
  const effectiveDirection: QuizDirection =
    quizMode === "typing" ? "kana_to_romaji" : direction;

  const availableKanaCount = useMemo(() => {
    const baseCount = ROW_GROUP_OPTIONS.filter((opt) =>
      selectedRows.includes(opt.id)
    ).reduce((sum, opt) => sum + opt.countPerScript, 0);
    return scriptFilter === "mixed" ? baseCount * 2 : baseCount;
  }, [selectedRows, scriptFilter]);

  const availableKanjiCount = useMemo(() => {
    if (kanjiCategory === "all") {
      return kanjiCategories.reduce((sum, c) => sum + c.count, 0);
    }
    return (
      kanjiCategories.find((c) => c.id === kanjiCategory)?.count ?? 15
    );
  }, [kanjiCategories, kanjiCategory]);

  const activeQuestionCountSetting =
    subject === "kanji" ? kanjiQuestionCount : kanaQuestionCount;

  const estimatedTotalQuestions = useMemo(() => {
    if (subject === "kanji") {
      if (kanjiQuestionCount > 0) return kanjiQuestionCount;
      if (isWeakness) return Math.max(1, weakCounts.kanji || 10);
      return kanjiQuestionType === "vocab_reading"
        ? availableKanjiCount * 3
        : availableKanjiCount;
    }
    if (kanaQuestionCount > 0) return kanaQuestionCount;
    if (isWeakness) return Math.max(1, weakCounts.kana || 10);
    return availableKanaCount;
  }, [
    subject,
    kanjiQuestionCount,
    kanaQuestionCount,
    isWeakness,
    weakCounts,
    kanjiQuestionType,
    availableKanjiCount,
    availableKanaCount,
  ]);

  const computedTimeLimitSeconds =
    timerMode === "countdown"
      ? Math.min(7200, Math.max(30, estimatedTotalQuestions * secondsPerQuestion))
      : 0;

  const willRepeatKana =
    !isWeakness &&
    kanaQuestionCount > 0 &&
    availableKanaCount > 0 &&
    kanaQuestionCount > availableKanaCount;

  const willRepeatKanji =
    !isWeakness &&
    kanjiQuestionCount > 0 &&
    kanjiQuestionType !== "vocab_reading" &&
    availableKanjiCount > 0 &&
    kanjiQuestionCount > availableKanjiCount;

  const toggleRow = (rowId: RowGroup) => {
    setSelectedRows((prev) =>
      prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId]
    );
  };

  const handleStartQuiz = async () => {
    setError(null);

    if (subject === "kana") {
      if (!isWeakness && selectedRows.length === 0) {
        setError("Pilih minimal 1 baris huruf untuk memulai ujian.");
        return;
      }

      setSubmitting(true);
      try {
        const generated = await quizApi.generate({
          script_filter: scriptFilter,
          quiz_mode: quizMode,
          direction: effectiveDirection,
          row_groups: isWeakness ? undefined : selectedRows,
          question_count: kanaQuestionCount,
          weakness_drill: isWeakness,
          timer_mode: timerMode,
          time_limit_seconds: computedTimeLimitSeconds,
        });

        saveActiveQuizSession(
          generated,
          generated.timer_mode ?? timerMode,
          generated.time_limit_seconds ?? computedTimeLimitSeconds
        );
        navigate("/quiz/session");
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Gagal membuat paket soal ujian. Coba lagi."
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const generated = await kanjiApi.generateQuiz({
        category: kanjiCategory,
        question_type: kanjiQuestionType,
        question_count: kanjiQuestionCount,
        weakness_drill: isWeakness,
        timer_mode: timerMode,
        time_limit_seconds: computedTimeLimitSeconds,
      });

      saveActiveKanjiSession(
        generated,
        generated.timer_mode ?? timerMode,
        generated.time_limit_seconds ?? computedTimeLimitSeconds
      );
      navigate("/quiz/session");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal membuat paket soal ujian Kanji. Coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const timerCard = (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="size-4" />
          Mode Waktu Ujian
        </CardTitle>
        <CardDescription>
          Pilih hitung waktu maju tanpa batas atau timer mundur untuk simulasi ritme JLPT N5.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTimerMode("countup")}
            className={cn(
              "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
              timerMode === "countup"
                ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                : "border-border bg-background hover:bg-muted/60"
            )}
          >
            <Clock className="mb-1.5 size-4" />
            <span className="text-sm font-semibold">Timer Maju</span>
            <span className="mt-0.5 text-xs text-muted-foreground">
              Stopwatch bebas tanpa batas waktu
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTimerMode("countdown")}
            className={cn(
              "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
              timerMode === "countdown"
                ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                : "border-border bg-background hover:bg-muted/60"
            )}
          >
            <Hourglass className="mb-1.5 size-4" />
            <span className="text-sm font-semibold">Timer Mundur</span>
            <span className="mt-0.5 text-xs text-muted-foreground">
              Auto-kumpul saat waktu habis
            </span>
          </button>
        </div>

        {timerMode === "countdown" && (
          <div className="space-y-2 rounded-xl border border-primary/20 bg-primary/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">
                Kecepatan Target JLPT:
              </span>
              <Badge variant="secondary" className="font-mono">
                Total batas waktu: {formatDuration(computedTimeLimitSeconds)}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {COUNTDOWN_PACE_OPTIONS.map((opt) => {
                const active = secondsPerQuestion === opt.secondsPerQuestion;
                return (
                  <button
                    key={opt.secondsPerQuestion}
                    type="button"
                    onClick={() => setSecondsPerQuestion(opt.secondsPerQuestion)}
                    className={cn(
                      "rounded-lg border px-2 py-2 text-center transition-all",
                      active
                        ? "border-primary bg-background text-primary ring-1 ring-primary"
                        : "border-border bg-background/60 hover:bg-background"
                    )}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Atur Ujian Persiapan JLPT N5
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mode ujian murni: jawaban benar/salah baru ditampilkan setelah kamu
            mengumpulkan seluruh soal. Target lulus N5: skor &ge; 80%.
          </p>
        </div>
      </div>

      {/* Switcher Materi: Kana vs Kanji N5 */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => {
            setError(null);
            setSubject("kana");
          }}
          className={cn(
            "flex items-center justify-between rounded-2xl border p-4 text-left transition-all",
            subject === "kana"
              ? "border-primary bg-primary/10 ring-1 ring-primary"
              : "border-border bg-card hover:bg-muted/50"
          )}
        >
          <div className="flex items-center gap-3">
            <span className="font-jp flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-lg font-bold text-primary">
              あア
            </span>
            <div>
              <p className="text-sm font-bold">Ujian Kana (Gojūon)</p>
              <p className="text-xs text-muted-foreground">
                46 Hiragana &amp; 46 Katakana · Pilihan Ganda / Ketik
              </p>
            </div>
          </div>
          {subject === "kana" && <Check className="size-4 text-primary" />}
        </button>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setSubject("kanji");
          }}
          className={cn(
            "flex items-center justify-between rounded-2xl border p-4 text-left transition-all",
            subject === "kanji"
              ? "border-amber-600/60 bg-amber-500/10 ring-1 ring-amber-600/50 dark:border-amber-400/60"
              : "border-border bg-card hover:bg-muted/50"
          )}
        >
          <div className="flex items-center gap-3">
            <span className="font-jp flex size-11 items-center justify-center rounded-xl border border-amber-600/25 bg-amber-500/15 text-lg font-bold text-amber-800 dark:text-amber-300">
              山川
            </span>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold">Ujian Kanji JLPT N5</p>
                <Badge className="bg-amber-500/20 text-[10px] text-amber-800 hover:bg-amber-500/20 dark:text-amber-300">
                  Alam (15)
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Pilihan ganda murni tanpa Romaji ala ujian JLPT
              </p>
            </div>
          </div>
          {subject === "kanji" && (
            <Check className="size-4 text-amber-700 dark:text-amber-300" />
          )}
        </button>
      </div>

      <Tabs
        value={drillType}
        onValueChange={(val) => {
          setError(null);
          setDrillType(val as "regular" | "weakness");
        }}
      >
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="regular" className="gap-2">
            <Sparkles className="size-3.5" />
            Ujian Reguler
          </TabsTrigger>
          <TabsTrigger value="weakness" className="gap-2">
            <Flame className="size-3.5 text-[#C84B31] dark:text-[#E56B55]" />
            {subject === "kanji" ? "Latih Kanji Salah" : "Latih Huruf Salah"}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {subject === "kanji" ? (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {/* 1. Kategori Kanji N5 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Mountain className="size-4" />
                  1. Kategori Kanji JLPT N5
                </CardTitle>
                <CardDescription>
                  Pilih materi Kanji N5 yang ingin diujikan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {kanjiCategories.map((cat) => {
                    const active = kanjiCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setKanjiCategory(cat.id)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border p-3.5 text-left transition-all",
                          active
                            ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                            : "border-border bg-background hover:bg-muted/60"
                        )}
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            Kanji {cat.label_id}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {cat.count} Kanji inti {cat.jlpt_level}
                          </p>
                        </div>
                        {active && <Check className="size-4 shrink-0" />}
                      </button>
                    );
                  })}

                  {kanjiCategories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setKanjiCategory("all")}
                      className={cn(
                        "flex items-center justify-between rounded-xl border p-3.5 text-left transition-all",
                        kanjiCategory === "all"
                          ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                          : "border-border bg-background hover:bg-muted/60"
                      )}
                    >
                      <div>
                        <p className="text-sm font-semibold">Semua Kategori N5</p>
                        <p className="text-xs text-muted-foreground">
                          Gabungkan seluruh Kanji N5
                        </p>
                      </div>
                      {kanjiCategory === "all" && (
                        <Check className="size-4 shrink-0" />
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <Award className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Format resmi JLPT N5: <strong>Pilihan Ganda 4 opsi</strong>{" "}
                    dengan Kana murni tanpa Romaji selama ujian berlangsung.
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* 2. Jumlah Soal Kanji */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">2. Jumlah Soal</CardTitle>
                <CardDescription>
                  Pilih jumlah soal. Untuk Bacaan Kosakata, mode &quot;Semua&quot;
                  menguji seluruh {availableKanjiCount * 3} contoh kata N5.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {KANJI_QUESTION_COUNTS.map((item) => {
                  const active = kanjiQuestionCount === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setKanjiQuestionCount(item.value)}
                      className={cn(
                        "rounded-xl border px-2 py-3 text-center text-sm font-semibold transition-all",
                        active
                          ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                          : "border-border bg-background hover:bg-muted/60"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* 3. Tipe Soal Kanji */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Languages className="size-4" />
                3. Tipe Soal Kanji JLPT N5
              </CardTitle>
              <CardDescription>
                Uji pemahaman arti, bentuk Kanji, bacaan Kun&apos;yomi/On&apos;yomi,
                atau bacaan kosakata dalam konteks kata.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {KANJI_QUESTION_TYPE_OPTIONS.map((item) => {
                const active = kanjiQuestionType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setKanjiQuestionType(item.id)}
                    className={cn(
                      "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                      active
                        ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                        : "border-border bg-background hover:bg-muted/60"
                    )}
                  >
                    <span className="text-sm font-semibold">{item.label}</span>
                    <span className="mt-1 text-xs text-muted-foreground">
                      {item.example}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {timerCard}

          {isWeakness && (
            <Card className="border-[#C84B31]/30 bg-[#C84B31]/5 dark:border-[#E56B55]/30">
              <CardContent className="flex items-start gap-3 py-5">
                <Flame className="mt-0.5 size-5 shrink-0 text-[#C84B31] dark:text-[#E56B55]" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    Mode Latih Ulang Kanji Salah
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Paket soal akan mengambil Kanji dengan akurasi terendah atau
                    yang pernah salah di riwayat ujianmu.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Jenis Huruf */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">1. Jenis Huruf</CardTitle>
                <CardDescription>
                  Pilih aksara dasar yang ingin diujikan (tanpa dakuten &amp; kombinasi).
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2.5">
                {[
                  { id: "hiragana" as const, label: "Hiragana", sample: "あいう" },
                  { id: "katakana" as const, label: "Katakana", sample: "アイウ" },
                  { id: "mixed" as const, label: "Campuran", sample: "あ・ア" },
                ].map((item) => {
                  const active = scriptFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScriptFilter(item.id)}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-all",
                        active
                          ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                          : "border-border bg-background hover:bg-muted/60"
                      )}
                    >
                      <span className="font-jp text-lg font-medium">
                        {item.sample}
                      </span>
                      <span className="mt-1 text-xs font-semibold">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            {/* Mode Menjawab */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">2. Mode Menjawab</CardTitle>
                <CardDescription>
                  Pilih format soal pilihan ganda atau ketik langsung.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQuizMode("multiple_choice")}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                    quizMode === "multiple_choice"
                      ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                      : "border-border bg-background hover:bg-muted/60"
                  )}
                >
                  <ListChecks className="mb-2 size-5" />
                  <span className="text-sm font-semibold">Pilihan Ganda</span>
                  <span className="mt-0.5 text-xs text-muted-foreground">
                    Pilih 1 dari 4 opsi
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizMode("typing")}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-3.5 text-left transition-all",
                    quizMode === "typing"
                      ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                      : "border-border bg-background hover:bg-muted/60"
                  )}
                >
                  <Keyboard className="mb-2 size-5" />
                  <span className="text-sm font-semibold">Ketik Romaji</span>
                  <span className="mt-0.5 text-xs text-muted-foreground">
                    Tulis bunyi romajinya
                  </span>
                </button>
              </CardContent>
            </Card>
          </div>

          {/* Arah Soal & Jumlah Soal */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowLeftRight className="size-4" />
                  3. Arah Soal
                </CardTitle>
                <CardDescription>
                  {quizMode === "typing"
                    ? "Mode ketik otomatis menggunakan arah Kana → Romaji."
                    : "Tentukan apakah soal menampilkan huruf Kana atau Romaji."}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDirection("kana_to_romaji")}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all",
                    effectiveDirection === "kana_to_romaji"
                      ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                      : "border-border bg-background hover:bg-muted/60"
                  )}
                >
                  <p className="text-sm font-semibold">Kana → Romaji</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Lihat <span className="font-jp font-medium">し</span>, jawab{" "}
                    <span className="font-mono">shi</span>
                  </p>
                </button>

                <button
                  type="button"
                  disabled={quizMode === "typing"}
                  onClick={() => setDirection("romaji_to_kana")}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-45",
                    effectiveDirection === "romaji_to_kana"
                      ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                      : "border-border bg-background hover:bg-muted/60"
                  )}
                >
                  <p className="text-sm font-semibold">Romaji → Kana</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Lihat <span className="font-mono">shi</span>, pilih{" "}
                    <span className="font-jp font-medium">し</span>
                  </p>
                </button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">4. Jumlah Soal</CardTitle>
                <CardDescription>
                  Pilih jumlah soal. Jika melebihi jumlah huruf terpilih, huruf akan diacak
                  berulang secara merata.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-4 gap-2.5">
                {KANA_QUESTION_COUNTS.map((item) => {
                  const active = kanaQuestionCount === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setKanaQuestionCount(item.value)}
                      className={cn(
                        "rounded-xl border px-2 py-3 text-center text-sm font-semibold transition-all",
                        active
                          ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                          : "border-border bg-background hover:bg-muted/60"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {timerCard}

          {/* Filter Baris Huruf */}
          {!isWeakness ? (
            <Card>
              <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    5. Filter Baris Huruf
                    <Badge variant="secondary">
                      {availableKanaCount} huruf tersedia
                    </Badge>
                  </CardTitle>
                  <CardDescription>
                    Cocok untuk hafalan bertahap, misalnya baris あ, か, dan さ saja dulu.
                    Opsi jawaban pilihan ganda juga diprioritaskan dari baris yang dipilih.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedRows(ALL_ROW_GROUPS)}
                  >
                    Pilih Semua
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedRows([])}
                  >
                    Reset
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {ROW_GROUP_OPTIONS.map((row) => {
                    const active = selectedRows.includes(row.id);
                    const labelChar =
                      scriptFilter === "katakana"
                        ? row.katakanaLabel
                        : scriptFilter === "hiragana"
                          ? row.hiraganaLabel
                          : `${row.hiraganaLabel} / ${row.katakanaLabel}`;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => toggleRow(row.id)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all",
                          active
                            ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        )}
                      >
                        <div>
                          <p className="font-jp text-base font-medium leading-tight">
                            {labelChar}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            {row.title} ({row.countPerScript})
                          </p>
                        </div>
                        {active && <Check className="size-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-[#C84B31]/30 bg-[#C84B31]/5 dark:border-[#E56B55]/30">
              <CardContent className="flex items-start gap-3 py-5">
                <Flame className="mt-0.5 size-5 shrink-0 text-[#C84B31] dark:text-[#E56B55]" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    Mode Latih Ulang Huruf Salah
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Paket soal akan diambil otomatis dari huruf-huruf yang paling
                    sering salah atau belum terjawab di riwayat ujianmu
                    (diprioritaskan akurasi terendah).
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
        <p className="text-xs text-muted-foreground">
          {subject === "kanji"
            ? isWeakness
              ? activeQuestionCountSetting === 0
                ? "Semua Kanji kelemahanmu akan diujikan."
                : `Siap mengacak ${activeQuestionCountSetting} soal Kanji dari daftar kelemahanmu.`
              : willRepeatKanji
                ? `Siap mengacak ${activeQuestionCountSetting} soal Kanji dari ${availableKanjiCount} Kanji terpilih.`
                : `Siap mengacak ${estimatedTotalQuestions} soal Kanji JLPT N5.`
            : isWeakness
              ? activeQuestionCountSetting === 0
                ? "Semua huruf kelemahanmu akan diujikan."
                : `Siap mengacak ${activeQuestionCountSetting} soal dari daftar huruf kelemahanmu.`
              : availableKanaCount === 0
                ? "Pilih minimal 1 baris huruf untuk memulai ujian."
                : willRepeatKana
                  ? `Siap mengacak ${estimatedTotalQuestions} soal dari ${availableKanaCount} huruf terpilih (huruf diulang secara merata).`
                  : `Siap mengacak ${estimatedTotalQuestions} soal dari ${availableKanaCount} huruf terpilih.`}
        </p>
        <Button
          size="lg"
          disabled={
            submitting ||
            (subject === "kana" && !isWeakness && selectedRows.length === 0)
          }
          onClick={() => void handleStartQuiz()}
          className="px-8"
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Play className="size-4" />
          )}
          {subject === "kanji" ? "Mulai Ujian Kanji" : "Mulai Ujian"}
        </Button>
      </div>
    </div>
  );
}
