import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  PenTool,
  PlayCircle,
  RefreshCw,
  Volume2,
} from "lucide-react";
import { ScriptBadge } from "@/components/kana/KanaBadges";
import { KanaWritingPad } from "@/components/kana/KanaWritingPad";
import { KanjiDetailDialog } from "@/components/kanji/KanjiDetailDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getKanaStrokeData } from "@/data/kanaStrokes";
import { ApiError, kanaApi, kanjiApi } from "@/lib/api";
import { formatDateTimeID, formatKanjiCategoryLabel } from "@/lib/kanaMeta";
import { isSpeechSupported, speakKana, stopSpeech } from "@/lib/speech";
import { cn } from "@/lib/utils";
import type {
  KanaScript,
  KanaWithStat,
  KanjiCategorySummary,
  KanjiWithStat,
} from "@/types/api";

type ChartTab = KanaScript | "kanji";

const VOWEL_HEADERS = ["a", "i", "u", "e", "o"];
const ROW_LABELS = ["a", "k", "s", "t", "n", "h", "m", "y", "r", "w", "n*"];

export function KanaChartPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get("tab");
  const activeTab: ChartTab =
    rawTab === "kanji"
      ? "kanji"
      : rawTab === "katakana"
        ? "katakana"
        : "hiragana";

  const [items, setItems] = useState<KanaWithStat[]>([]);
  const [kanjiItems, setKanjiItems] = useState<KanjiWithStat[]>([]);
  const [kanjiCategories, setKanjiCategories] = useState<KanjiCategorySummary[]>([]);
  const [selectedKanjiCategory, setSelectedKanjiCategory] = useState<string>("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAccuracy, setShowAccuracy] = useState(true);
  const [selectedKanaId, setSelectedKanaId] = useState<number | null>(null);
  const [selectedKanjiId, setSelectedKanjiId] = useState<number | null>(null);
  const [dialogTab, setDialogTab] = useState<"detail" | "writing">("detail");

  const speechAvailable = useMemo(() => isSpeechSupported(), []);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [kanaRes, kanjiRes] = await Promise.all([
        kanaApi.list(),
        kanjiApi.list(),
      ]);
      setItems(kanaRes.items);
      setKanjiItems(kanjiRes.items);
      setKanjiCategories(kanjiRes.categories);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat tabel huruf & kanji."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([kanaApi.list(), kanjiApi.list()])
      .then(([kanaRes, kanjiRes]) => {
        if (!cancelled) {
          setItems(kanaRes.items);
          setKanjiItems(kanjiRes.items);
          setKanjiCategories(kanjiRes.categories);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Gagal memuat tabel huruf & kanji."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      stopSpeech();
    };
  }, []);

  const handleTabChange = (next: ChartTab) => {
    stopSpeech();
    setSearchParams({ tab: next }, { replace: true });
  };

  const scriptItems = useMemo(() => {
    if (activeTab === "kanji") return [];
    return items
      .filter((item) => item.script === activeTab)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [items, activeTab]);

  const filteredKanjiItems = useMemo(() => {
    const list =
      selectedKanjiCategory === "all"
        ? kanjiItems
        : kanjiItems.filter((k) => k.category === selectedKanjiCategory);
    return [...list].sort((a, b) => a.sort_order - b.sort_order);
  }, [kanjiItems, selectedKanjiCategory]);

  const practicedWritingCount = useMemo(() => {
    if (activeTab === "kanji") {
      return filteredKanjiItems.filter(
        (k) => (k.writing_progress?.completed_count ?? 0) > 0
      ).length;
    }
    return scriptItems.filter(
      (c) => (c.writing_progress?.completed_count ?? 0) > 0
    ).length;
  }, [activeTab, filteredKanjiItems, scriptItems]);

  const totalTabItems =
    activeTab === "kanji" ? filteredKanjiItems.length : scriptItems.length;

  const selectedKana = useMemo(() => {
    if (selectedKanaId === null) return null;
    return items.find((item) => item.id === selectedKanaId) ?? null;
  }, [items, selectedKanaId]);

  const selectedIndex = useMemo(() => {
    if (selectedKanaId === null) return -1;
    return scriptItems.findIndex((item) => item.id === selectedKanaId);
  }, [scriptItems, selectedKanaId]);

  const hasPrevKana = selectedIndex > 0;
  const hasNextKana =
    selectedIndex >= 0 && selectedIndex + 1 < scriptItems.length;

  const selectedKanji = useMemo(() => {
    if (selectedKanjiId === null) return null;
    return kanjiItems.find((item) => item.id === selectedKanjiId) ?? null;
  }, [kanjiItems, selectedKanjiId]);

  const selectedKanjiIndex = useMemo(() => {
    if (selectedKanjiId === null) return -1;
    return filteredKanjiItems.findIndex((item) => item.id === selectedKanjiId);
  }, [filteredKanjiItems, selectedKanjiId]);

  const hasPrevKanji = selectedKanjiIndex > 0;
  const hasNextKanji =
    selectedKanjiIndex >= 0 &&
    selectedKanjiIndex + 1 < filteredKanjiItems.length;

  const selectedStrokeCount = useMemo(() => {
    if (!selectedKana) return 0;
    return getKanaStrokeData(selectedKana.character)?.strokes.length ?? 0;
  }, [selectedKana]);

  const handleOpenKana = (kana: KanaWithStat) => {
    stopSpeech();
    setSelectedKanaId(kana.id);
    setDialogTab("detail");
  };

  const handleCloseDialog = () => {
    stopSpeech();
    setSelectedKanaId(null);
  };

  const handlePrevKana = useCallback(() => {
    if (!hasPrevKana) return;
    stopSpeech();
    setSelectedKanaId(scriptItems[selectedIndex - 1].id);
  }, [hasPrevKana, scriptItems, selectedIndex]);

  const handleNextKana = useCallback(() => {
    if (!hasNextKana) return;
    stopSpeech();
    setSelectedKanaId(scriptItems[selectedIndex + 1].id);
  }, [hasNextKana, scriptItems, selectedIndex]);

  const handleRecordWriting = useCallback(
    async (kanaId: number, mistakes: number) => {
      const res = await kanaApi.recordWritingPractice(kanaId, { mistakes });
      setItems((prev) =>
        prev.map((item) =>
          item.id === kanaId
            ? { ...item, writing_progress: res.writing_progress }
            : item
        )
      );
    },
    []
  );

  const handleOpenKanji = (kanji: KanjiWithStat) => {
    stopSpeech();
    setSelectedKanjiId(kanji.id);
  };

  const handleCloseKanjiDialog = () => {
    stopSpeech();
    setSelectedKanjiId(null);
  };

  const handlePrevKanji = useCallback(() => {
    if (!hasPrevKanji) return;
    stopSpeech();
    setSelectedKanjiId(filteredKanjiItems[selectedKanjiIndex - 1].id);
  }, [hasPrevKanji, filteredKanjiItems, selectedKanjiIndex]);

  const handleNextKanji = useCallback(() => {
    if (!hasNextKanji) return;
    stopSpeech();
    setSelectedKanjiId(filteredKanjiItems[selectedKanjiIndex + 1].id);
  }, [hasNextKanji, filteredKanjiItems, selectedKanjiIndex]);

  const handleRecordKanjiWriting = useCallback(
    async (kanjiId: number, mistakes: number) => {
      const res = await kanjiApi.recordWritingPractice(kanjiId, { mistakes });
      setKanjiItems((prev) =>
        prev.map((item) =>
          item.id === kanjiId
            ? { ...item, writing_progress: res.writing_progress }
            : item
        )
      );
    },
    []
  );

  const gridMatrix = useMemo(() => {
    const matrix: (KanaWithStat | null)[][] = Array.from({ length: 11 }, () =>
      Array.from({ length: 5 }, () => null)
    );
    if (activeTab === "kanji") return matrix;
    for (const item of items) {
      if (item.script !== activeTab) continue;
      if (
        item.grid_row >= 0 &&
        item.grid_row < 11 &&
        item.grid_col >= 0 &&
        item.grid_col < 5
      ) {
        matrix[item.grid_row][item.grid_col] = item;
      }
    }
    return matrix;
  }, [items, activeTab]);

  const getAccuracyStyle = (item: {
    stats: { total_attempts: number; accuracy_percent: number } | null;
  }) => {
    if (!showAccuracy || !item.stats || item.stats.total_attempts === 0) {
      return "border-border bg-background hover:border-primary/50 hover:bg-muted/40";
    }
    const acc = item.stats.accuracy_percent;
    if (acc >= 80) {
      return "border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15";
    }
    if (acc >= 50) {
      return "border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15";
    }
    return "border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/15";
  };

  const targetQuizCategory =
    selectedKanjiCategory === "all" ? "nature" : selectedKanjiCategory;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {activeTab === "kanji"
              ? "Tabel Belajar Kanji JLPT N5"
              : "Tabel Belajar Gojūon (46 Huruf Dasar)"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeTab === "kanji"
              ? "Pelajari 15 Kanji Alam inti JLPT N5 beserta bacaan Kun'yomi & On'yomi, kosakata N5, audio pelafalan, dan latihan menulis."
              : "Pelajari 46 huruf dasar Hiragana & Katakana beserta panduan urutan goresan dan latihan menulisnya. Klik huruf mana saja untuk membuka detail dan kanvas menulis."}
          </p>
        </div>

        <Button
          onClick={() => {
            if (activeTab === "kanji") {
              navigate(
                `/quiz/setup?subject=kanji&category=${encodeURIComponent(targetQuizCategory)}`
              );
            } else {
              navigate(`/quiz/setup?script=${activeTab}`);
            }
          }}
        >
          <PlayCircle className="size-4" />
          {activeTab === "kanji"
            ? `Uji Kanji ${formatKanjiCategoryLabel(targetQuizCategory)} N5`
            : `Uji ${activeTab === "hiragana" ? "Hiragana" : "Katakana"}`}
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={activeTab}
            onValueChange={(v) => handleTabChange(v as ChartTab)}
          >
            <TabsList>
              <TabsTrigger value="hiragana">Hiragana (46)</TabsTrigger>
              <TabsTrigger value="katakana">Katakana (46)</TabsTrigger>
              <TabsTrigger value="kanji">
                Kanji N5 ({kanjiItems.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {!loading && !error && (
            <Badge
              variant="outline"
              className="gap-1.5 border-primary/25 bg-primary/5 px-2.5 py-1 text-xs font-medium text-foreground"
            >
              <PenTool className="size-3.5 text-primary" />
              {practicedWritingCount}/{totalTabItems}{" "}
              {activeTab === "kanji" ? "kanji" : "huruf"} dilatih menulis
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Checkbox
            id="show-accuracy"
            checked={showAccuracy}
            onCheckedChange={(checked) => setShowAccuracy(checked === true)}
          />
          <Label htmlFor="show-accuracy" className="cursor-pointer text-sm">
            Tampilkan indikator akurasi saya
          </Label>
        </div>
      </div>

      {activeTab === "kanji" && !loading && !error && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Kategori N5:
          </span>
          <Button
            type="button"
            size="xs"
            variant={selectedKanjiCategory === "all" ? "default" : "outline"}
            onClick={() => setSelectedKanjiCategory("all")}
          >
            Semua N5 ({kanjiItems.length})
          </Button>
          {kanjiCategories.map((cat) => (
            <Button
              key={cat.id}
              type="button"
              size="xs"
              variant={selectedKanjiCategory === cat.id ? "default" : "outline"}
              onClick={() => setSelectedKanjiCategory(cat.id)}
            >
              {cat.label_id} ({cat.count})
            </Button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {showAccuracy && (
          <>
            <span>Keterangan warna akurasi:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded border border-emerald-500/50 bg-emerald-500/20" />
              &ge; 80% (Kuat)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded border border-amber-500/50 bg-amber-500/20" />
              50–79% (Cukup)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded border border-rose-500/50 bg-rose-500/20" />
              &lt; 50% (Perlu Latihan)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded border border-border bg-background" />
              Belum diuji
            </span>
          </>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
            <PenTool className="size-2.5" />
          </span>
          Sudah dilatih menulis
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
          {Array.from({ length: 15 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <AlertCircle className="size-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" onClick={() => void loadAll()}>
              <RefreshCw className="size-4" />
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      ) : activeTab === "kanji" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Kanji Alam JLPT N5 ({filteredKanjiItems.length} Karakter)
            </CardTitle>
            <CardDescription>
              Klik kartu Kanji untuk mempelajari Kun&apos;yomi, On&apos;yomi,
              contoh kosakata N5, audio pelafalan, dan latihan menulis goresan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {filteredKanjiItems.map((kanji) => {
                const writingCount =
                  kanji.writing_progress?.completed_count ?? 0;
                const readingPreview =
                  kanji.quiz_kunyomi || kanji.quiz_onyomi || "—";

                return (
                  <button
                    key={kanji.id}
                    type="button"
                    onClick={() => handleOpenKanji(kanji)}
                    className={cn(
                      "relative flex min-h-32 flex-col items-center justify-between rounded-xl border p-3 text-center transition-all",
                      getAccuracyStyle(kanji)
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {kanji.stroke_count} gores
                      </span>
                      {writingCount > 0 && (
                        <span
                          title={`Sudah dilatih menulis ${writingCount}x`}
                          aria-label={`Sudah dilatih menulis ${writingCount} kali`}
                          className="inline-flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                        >
                          <PenTool className="size-2.5" />
                        </span>
                      )}
                    </div>

                    <span className="font-jp my-1.5 text-4xl leading-none font-medium sm:text-5xl">
                      {kanji.character}
                    </span>

                    <div className="w-full space-y-0.5">
                      <p className="truncate text-xs font-semibold">
                        {kanji.meaning_id}
                      </p>
                      <p className="font-jp text-[11px] text-muted-foreground">
                        {readingPreview}
                      </p>
                      {showAccuracy &&
                        kanji.stats &&
                        kanji.stats.total_attempts > 0 && (
                          <p className="text-[10px] font-medium text-muted-foreground">
                            Akurasi {kanji.stats.accuracy_percent}%
                          </p>
                        )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Susunan Tradisional 5 Kolom (
              {activeTab === "hiragana" ? "Hiragana" : "Katakana"})
            </CardTitle>
            <CardDescription>
              Klik kartu huruf untuk melihat detail pelafalan, panduan urutan
              goresan, dan latihan menulis.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {/* Header Kolom Vokal */}
            <div className="grid grid-cols-[2rem_repeat(5,minmax(0,1fr))] gap-2 text-center sm:grid-cols-[2.5rem_repeat(5,minmax(0,1fr))] sm:gap-3">
              <div />
              {VOWEL_HEADERS.map((v) => (
                <div
                  key={v}
                  className="py-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                >
                  {v}
                </div>
              ))}
            </div>

            {/* 11 Baris Gojuon */}
            <div className="space-y-2 sm:space-y-2.5">
              {gridMatrix.map((row, rIdx) => (
                <div
                  key={rIdx}
                  className="grid grid-cols-[2rem_repeat(5,minmax(0,1fr))] items-stretch gap-2 sm:grid-cols-[2.5rem_repeat(5,minmax(0,1fr))] sm:gap-3"
                >
                  <div className="flex items-center justify-center text-xs font-semibold text-muted-foreground uppercase">
                    {ROW_LABELS[rIdx]}
                  </div>

                  {row.map((cell, cIdx) => {
                    if (!cell) {
                      return (
                        <div
                          key={`empty-${rIdx}-${cIdx}`}
                          aria-hidden="true"
                          className="min-h-20 rounded-xl border border-dashed border-border/35 bg-muted/15 sm:min-h-24"
                        />
                      );
                    }

                    const writingCount =
                      cell.writing_progress?.completed_count ?? 0;

                    return (
                      <button
                        key={cell.id}
                        type="button"
                        onClick={() => handleOpenKana(cell)}
                        className={cn(
                          "relative flex min-h-20 flex-col items-center justify-center rounded-xl border p-2 text-center transition-all sm:min-h-24",
                          getAccuracyStyle(cell)
                        )}
                      >
                        {writingCount > 0 && (
                          <span
                            title={`Sudah dilatih menulis ${writingCount}x`}
                            aria-label={`Sudah dilatih menulis ${writingCount} kali`}
                            className="absolute top-1.5 right-1.5 inline-flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          >
                            <PenTool className="size-2.5" />
                          </span>
                        )}

                        <span className="font-jp text-3xl leading-none font-medium sm:text-4xl">
                          {cell.character}
                        </span>
                        <span className="mt-1.5 text-xs font-semibold tracking-wide">
                          {cell.romaji}
                        </span>
                        {showAccuracy &&
                          cell.stats &&
                          cell.stats.total_attempts > 0 && (
                            <span className="mt-0.5 text-[10px] text-muted-foreground">
                              {cell.stats.accuracy_percent}%
                            </span>
                          )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dialog Detail & Latihan Menulis Huruf */}
      <Dialog
        open={selectedKana !== null}
        onOpenChange={(open) => {
          if (!open) handleCloseDialog();
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          {selectedKana && (
            <>
              <DialogHeader className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ScriptBadge script={selectedKana.script} />
                    <Badge variant="outline">
                      Baris {selectedKana.row_group}
                    </Badge>
                    {selectedStrokeCount > 0 && (
                      <Badge variant="secondary">
                        {selectedStrokeCount} goresan
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={!hasPrevKana}
                      onClick={handlePrevKana}
                      aria-label="Huruf sebelumnya"
                      title="Huruf sebelumnya"
                    >
                      <ChevronLeft className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={!hasNextKana}
                      onClick={handleNextKana}
                      aria-label="Huruf berikutnya"
                      title="Huruf berikutnya"
                    >
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-3 py-2">
                  <div className="flex items-center gap-3">
                    <div className="font-jp flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-2xl font-medium">
                      {selectedKana.character}
                    </div>
                    <div>
                      <DialogTitle className="text-base leading-tight">
                        {selectedKana.romaji}
                        {selectedKana.alt_romaji && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            ({selectedKana.alt_romaji})
                          </span>
                        )}
                      </DialogTitle>
                      <DialogDescription className="mt-0.5 text-xs">
                        Pelafalan, statistik, panduan goresan &amp; latihan menulis.
                      </DialogDescription>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!speechAvailable}
                    onClick={() => speakKana(selectedKana.character)}
                    title={
                      speechAvailable
                        ? `Dengarkan pelafalan ${selectedKana.character}`
                        : "Audio pelafalan tidak didukung di browser ini"
                    }
                  >
                    <Volume2 className="size-4" />
                    <span className="hidden sm:inline">Dengar</span>
                  </Button>
                </div>
              </DialogHeader>

              <Tabs
                value={dialogTab}
                onValueChange={(v) =>
                  setDialogTab(v === "writing" ? "writing" : "detail")
                }
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="detail">Detail &amp; Statistik</TabsTrigger>
                  <TabsTrigger value="writing">Latihan Menulis</TabsTrigger>
                </TabsList>

                <TabsContent value="detail" className="mt-3 space-y-4">
                  <div className="flex flex-col items-center gap-3 pt-1">
                    <div className="font-jp flex size-28 items-center justify-center rounded-2xl border border-border bg-muted/30 text-7xl font-medium">
                      {selectedKana.character}
                    </div>

                    <div className="text-center">
                      <p className="text-2xl font-bold tracking-wide">
                        {selectedKana.romaji}
                      </p>
                      {selectedKana.alt_romaji && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Alternatif saat mengetik:{" "}
                          <span className="font-mono font-medium text-foreground">
                            {selectedKana.alt_romaji}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Statistik Akurasi Ujian */}
                  <div className="w-full rounded-xl border border-border bg-muted/20 p-4">
                    {selectedKana.stats &&
                    selectedKana.stats.total_attempts > 0 ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            Akurasi Ujian
                          </span>
                          <span className="font-bold">
                            {selectedKana.stats.accuracy_percent}%
                          </span>
                        </div>
                        <Progress
                          value={selectedKana.stats.accuracy_percent}
                          className="h-2"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>
                            Total diuji: {selectedKana.stats.total_attempts}x
                          </span>
                          <span>
                            Benar {selectedKana.stats.correct_count} · Salah{" "}
                            {selectedKana.stats.wrong_count}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-center text-xs text-muted-foreground">
                        Huruf ini belum pernah muncul di ujianmu.
                      </p>
                    )}
                  </div>

                  {/* Progres Latihan Menulis */}
                  <div className="w-full rounded-xl border border-border bg-muted/20 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                        <PenTool className="size-3.5 text-primary" />
                        Progres Latihan Menulis
                      </span>
                      {selectedKana.writing_progress &&
                        selectedKana.writing_progress.completed_count > 0 && (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          >
                            Sudah Dilatih
                          </Badge>
                        )}
                    </div>

                    {selectedKana.writing_progress &&
                    selectedKana.writing_progress.completed_count > 0 ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg border border-border bg-background px-3 py-2">
                            <p className="text-muted-foreground">
                              Selesai Menulis
                            </p>
                            <p className="mt-0.5 text-base font-bold">
                              {selectedKana.writing_progress.completed_count}x
                            </p>
                          </div>
                          <div className="rounded-lg border border-border bg-background px-3 py-2">
                            <p className="text-muted-foreground">
                              Tanpa Kesalahan
                            </p>
                            <p className="mt-0.5 text-base font-bold">
                              {selectedKana.writing_progress.perfect_count}x
                            </p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Terakhir dilatih:{" "}
                          {formatDateTimeID(
                            selectedKana.writing_progress.last_practiced_at
                          )}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2.5 py-1 text-center">
                        <p className="text-xs text-muted-foreground">
                          Belum pernah dilatih menulis.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setDialogTab("writing")}
                        >
                          <PenTool className="size-3.5" />
                          Mulai Latihan Menulis
                        </Button>
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="writing" className="mt-3">
                  <KanaWritingPad
                    kana={selectedKana}
                    onGuidedComplete={handleRecordWriting}
                    onNextKana={handleNextKana}
                    hasNextKana={hasNextKana}
                  />
                </TabsContent>
              </Tabs>

              <DialogFooter className="gap-2 sm:justify-between">
                <Button variant="ghost" onClick={handleCloseDialog}>
                  Tutup
                </Button>
                <Button
                  onClick={() => {
                    const { script, row_group } = selectedKana;
                    handleCloseDialog();
                    navigate(`/quiz/setup?script=${script}&row=${row_group}`);
                  }}
                >
                  <PlayCircle className="size-4" />
                  Latih Baris Ini
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <KanjiDetailDialog
        kanji={selectedKanji}
        hasPrev={hasPrevKanji}
        hasNext={hasNextKanji}
        onPrev={handlePrevKanji}
        onNext={handleNextKanji}
        onClose={handleCloseKanjiDialog}
        onRecordWriting={handleRecordKanjiWriting}
        onStartQuiz={(cat) =>
          navigate(
            `/quiz/setup?subject=kanji&category=${encodeURIComponent(cat)}`
          )
        }
      />
    </div>
  );
}
