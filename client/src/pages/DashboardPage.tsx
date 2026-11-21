import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  GraduationCap,
  Mountain,
  PlayCircle,
  RefreshCw,
  Target,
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
import { useAuth } from "@/context/AuthContext";
import { ApiError, statsApi } from "@/lib/api";
import {
  formatDateTimeID,
  formatDuration,
  formatKanjiCategoryLabel,
} from "@/lib/kanaMeta";
import type { OverviewStatsResponse } from "@/types/api";

function getPillarRoute(id: string): { chart: string; quiz: string; glyph: string } {
  switch (id) {
    case "hiragana":
      return {
        chart: "/chart?tab=hiragana",
        quiz: "/quiz/setup?subject=kana&script=hiragana",
        glyph: "あ",
      };
    case "katakana":
      return {
        chart: "/chart?tab=katakana",
        quiz: "/quiz/setup?subject=kana&script=katakana",
        glyph: "ア",
      };
    default:
      return {
        chart: "/chart?tab=kanji",
        quiz: "/quiz/setup?subject=kanji&category=nature",
        glyph: "山",
      };
  }
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState<OverviewStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weakTab, setWeakTab] = useState<"kana" | "kanji">("kana");

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await statsApi.overview();
      setOverview(data);
      if (data.total_weak_kana_count === 0 && data.total_weak_kanji_count > 0) {
        setWeakTab("kanji");
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat data statistik beranda."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    statsApi
      .overview()
      .then((data) => {
        if (!cancelled) {
          setOverview(data);
          if (data.total_weak_kana_count === 0 && data.total_weak_kanji_count > 0) {
            setWeakTab("kanji");
          }
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat data statistik beranda."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <Card className="border-destructive/30">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" onClick={() => void loadStats()}>
            <RefreshCw className="size-4" />
            Coba Lagi
          </Button>
        </CardContent>
      </Card>
    );
  }

  const totalWeakAll =
    overview.total_weak_kana_count + overview.total_weak_kanji_count;
  const quickWeakDrillUrl =
    overview.total_weak_kana_count === 0 && overview.total_weak_kanji_count > 0
      ? "/quiz/setup?subject=kanji&drill=weakness"
      : "/quiz/setup?drill=weakness";

  const kanaCombinedAcc =
    overview.hiragana_accuracy !== null && overview.katakana_accuracy !== null
      ? Math.round(
          ((overview.hiragana_accuracy + overview.katakana_accuracy) / 2) * 10
        ) / 10
      : (overview.hiragana_accuracy ?? overview.katakana_accuracy);

  const readiness = overview.n5_readiness;

  return (
    <div className="space-y-8">
      {/* Hero Ringkas */}
      <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-8">
        <span className="font-jp pointer-events-none absolute -right-4 -bottom-6 select-none text-8xl font-bold opacity-[0.04] sm:text-9xl">
          あ山
        </span>
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Badge variant="outline" className="text-xs font-medium">
              Target Lulus JLPT N5 · Hiragana, Katakana &amp; Kanji Alam
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Halo, {user?.username}! Siap persiapan JLPT N5?
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Kuasai 46 Hiragana, 46 Katakana, dan 15 Kanji Alam inti N5 dengan
              latihan menulis, ujian format JLPT tanpa Romaji, serta pelacakan
              kelemahan per akun.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={() => navigate("/quiz/setup")}>
              <PlayCircle className="size-4" />
              Mulai Ujian Baru
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate("/chart?tab=kanji")}
            >
              <Mountain className="size-4 text-amber-700 dark:text-amber-300" />
              Belajar Kanji Alam
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={totalWeakAll === 0}
              onClick={() => navigate(quickWeakDrillUrl)}
              title={
                totalWeakAll === 0
                  ? "Belum ada karakter yang salah di riwayatmu"
                  : "Latih khusus karakter yang sering salah"
              }
            >
              <Flame className="size-4 text-[#C84B31] dark:text-[#E56B55]" />
              Latih Salah
              {totalWeakAll > 0 && (
                <Badge className="ml-1 bg-[#C84B31] text-white dark:bg-[#E56B55] dark:text-black">
                  {totalWeakAll}
                </Badge>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* Progres Kesiapan JLPT N5 */}
      <Card className="border-border/80">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap className="size-5 text-primary" />
                Progres Kesiapan JLPT N5
              </CardTitle>
              <CardDescription>
                Karakter dianggap dikuasai jika sudah diuji dengan akurasi &ge;{" "}
                {readiness.passing_threshold}%.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="px-2.5 py-1 text-xs">
                {readiness.total_mastered_items}/{readiness.total_active_items}{" "}
                karakter dikuasai
              </Badge>
              <span className="text-2xl font-bold text-primary">
                {readiness.overall_percent}%
              </span>
            </div>
          </div>
          <Progress value={readiness.overall_percent} className="mt-3 h-2.5" />
        </CardHeader>

        <CardContent className="grid gap-4 md:grid-cols-3">
          {readiness.pillars.map((pillar) => {
            const routes = getPillarRoute(pillar.id);
            return (
              <div
                key={pillar.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-background p-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-jp flex size-8 items-center justify-center rounded-lg border border-border bg-muted/40 text-sm font-bold">
                        {routes.glyph}
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{pillar.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {pillar.mastered_count}/{pillar.total_count} dikuasai
                        </p>
                      </div>
                    </div>
                    <span className="text-base font-bold">
                      {pillar.mastery_percent}%
                    </span>
                  </div>

                  <Progress value={pillar.mastery_percent} className="h-1.5" />
                </div>

                <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    Akurasi:{" "}
                    <strong className="text-foreground">
                      {pillar.average_accuracy !== null
                        ? `${pillar.average_accuracy}%`
                        : "Belum diuji"}
                    </strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      to={routes.chart}
                      className="font-medium text-muted-foreground hover:text-foreground"
                    >
                      Tabel
                    </Link>
                    <span className="text-border">·</span>
                    <Link
                      to={routes.quiz}
                      className="font-semibold text-primary hover:underline"
                    >
                      Latih
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Kartu KPI */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Total Ujian Selesai</span>
              <ClipboardList className="size-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-3xl font-bold">
              {overview.total_attempts}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {overview.total_questions_answered} soal dikerjakan
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Rata-rata Skor</span>
              <Award className="size-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-3xl font-bold">
              {overview.total_attempts > 0 ? `${overview.average_score}%` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Skor terbaik:{" "}
              {overview.total_attempts > 0
                ? `${overview.best_score}%`
                : "Belum ada"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Akurasi Kana</span>
              <span className="font-jp text-sm font-bold text-primary">あア</span>
            </CardDescription>
            <CardTitle className="text-3xl font-bold">
              {kanaCombinedAcc !== null ? `${kanaCombinedAcc}%` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Progress value={kanaCombinedAcc ?? 0} className="h-1.5" />
            <p className="text-[11px] text-muted-foreground">
              あ{" "}
              {overview.hiragana_accuracy !== null
                ? `${overview.hiragana_accuracy}%`
                : "—"}{" "}
              · ア{" "}
              {overview.katakana_accuracy !== null
                ? `${overview.katakana_accuracy}%`
                : "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Akurasi Kanji N5</span>
              <span className="font-jp text-sm font-bold text-amber-700 dark:text-amber-300">
                山
              </span>
            </CardDescription>
            <CardTitle className="text-3xl font-bold">
              {overview.kanji_accuracy !== null
                ? `${overview.kanji_accuracy}%`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Progress value={overview.kanji_accuracy ?? 0} className="h-1.5" />
            <p className="text-[11px] text-muted-foreground">
              15 Kanji Alam JLPT N5
            </p>
          </CardContent>
        </Card>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Karakter Paling Sering Salah */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="size-4 text-[#C84B31] dark:text-[#E56B55]" />
                Paling Sering Salah
              </CardTitle>
              <CardDescription>
                Fokuskan latihan ulang pada huruf atau Kanji dengan akurasi terendah.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                value={weakTab}
                onValueChange={(v) => setWeakTab(v as "kana" | "kanji")}
              >
                <TabsList className="h-8">
                  <TabsTrigger value="kana" className="px-2.5 text-xs">
                    Kana ({overview.total_weak_kana_count})
                  </TabsTrigger>
                  <TabsTrigger value="kanji" className="px-2.5 text-xs">
                    Kanji N5 ({overview.total_weak_kanji_count})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {weakTab === "kana" && overview.total_weak_kana_count > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate("/quiz/setup?drill=weakness")}
                >
                  Latih Ulang
                  <ArrowRight className="size-3.5" />
                </Button>
              )}

              {weakTab === "kanji" && overview.total_weak_kanji_count > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    navigate("/quiz/setup?subject=kanji&drill=weakness")
                  }
                >
                  Latih Ulang
                  <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent>
            {weakTab === "kanji" ? (
              overview.weakest_kanji.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
                  {overview.kanji_accuracy === null ? (
                    <>
                      <Mountain className="mb-2 size-7 text-muted-foreground" />
                      <p className="text-sm font-medium">
                        Belum ada data ujian Kanji N5
                      </p>
                      <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                        Mulai ujian Kanji Alam N5 untuk melacak Kanji yang masih
                        perlu diulang.
                      </p>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mb-2 size-7 text-emerald-600 dark:text-emerald-400" />
                      <p className="text-sm font-medium">
                        Belum ada Kanji yang salah — luar biasa!
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Coba simulasi Timer Mundur untuk menguji kecepatan baca N5.
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {overview.weakest_kanji.map((item) => (
                    <div
                      key={item.kanji.id}
                      className="flex flex-col justify-between rounded-xl border border-border/80 bg-background p-3 transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-jp text-3xl font-medium">
                          {item.kanji.character}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {formatKanjiCategoryLabel(item.kanji.category)}
                        </Badge>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="truncate text-xs font-semibold">
                            {item.kanji.meaning_id}
                          </span>
                          <span className="shrink-0 text-xs font-medium text-destructive">
                            {item.accuracy_percent}%
                          </span>
                        </div>
                        <Progress
                          value={item.accuracy_percent}
                          className="h-1.5"
                        />
                        <p className="text-[11px] text-muted-foreground">
                          Salah {item.wrong_count} dari {item.total_attempts}x
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : overview.weakest_kana.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
                {overview.total_attempts === 0 ? (
                  <>
                    <BookOpen className="mb-2 size-7 text-muted-foreground" />
                    <p className="text-sm font-medium">Belum ada data latihan</p>
                    <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                      Selesaikan ujian pertamamu agar sistem dapat mendeteksi
                      huruf yang perlu diulang.
                    </p>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mb-2 size-7 text-emerald-600 dark:text-emerald-400" />
                    <p className="text-sm font-medium">
                      Belum ada huruf Kana yang salah — mantap!
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Lanjutkan ke modul Kanji Alam N5 atau coba mode Ketik Romaji.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {overview.weakest_kana.map((item) => (
                  <div
                    key={item.kana.id}
                    className="flex flex-col justify-between rounded-xl border border-border/80 bg-background p-3 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between">
                      <span className="font-jp text-3xl font-medium">
                        {item.kana.character}
                      </span>
                      <ScriptBadge script={item.kana.script} />
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-semibold">
                          {item.kana.romaji}
                        </span>
                        <span className="text-xs font-medium text-destructive">
                          {item.accuracy_percent}%
                        </span>
                      </div>
                      <Progress
                        value={item.accuracy_percent}
                        className="h-1.5"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Salah {item.wrong_count} dari {item.total_attempts}x
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Riwayat Ujian Terbaru */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg">Riwayat Ujian Terbaru</CardTitle>
              <CardDescription>
                Klik sesi untuk melihat pembahasan lengkap.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/history">
                Semua
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {overview.recent_attempts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
                <p className="text-sm font-medium">Belum ada riwayat ujian</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Mulai ujian Hiragana, Katakana, atau Kanji N5 pertamamu sekarang.
                </p>
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={() => navigate("/quiz/setup")}
                >
                  Mulai Ujian
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {overview.recent_attempts.map((att) => (
                  <Link
                    key={att.id}
                    to={`/results/${att.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background p-3 transition-colors hover:border-primary/40 hover:bg-muted/30"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ScriptBadge script={att.script_filter} />
                        {att.subject === "kanji" ? (
                          <Badge variant="outline" className="text-[11px]">
                            {formatKanjiCategoryLabel(
                              att.kanji_category || "nature"
                            )}
                          </Badge>
                        ) : (
                          <ModeBadge mode={att.quiz_mode} />
                        )}
                        {att.is_weakness_drill && (
                          <Badge variant="secondary" className="text-[11px]">
                            Latih Ulang
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <DirectionBadge direction={att.direction} />
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          {formatDuration(att.duration_seconds)}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDateTimeID(att.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0 space-y-1 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <ScoreBadge score={att.score_percent} />
                        <N5PassBadge score={att.score_percent} compact />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {att.correct_count}/{att.total_questions} benar
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
