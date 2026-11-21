import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  PenTool,
  PlayCircle,
  Volume2,
} from "lucide-react";
import { ScriptBadge } from "@/components/kana/KanaBadges";
import { KanaWritingPad } from "@/components/kana/KanaWritingPad";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTimeID, formatKanjiCategoryLabel } from "@/lib/kanaMeta";
import { isSpeechSupported, speakJapanese } from "@/lib/speech";
import type { KanjiWithStat } from "@/types/api";

interface KanjiDetailDialogProps {
  kanji: KanjiWithStat | null;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onRecordWriting: (kanjiId: number, mistakes: number) => Promise<void>;
  onStartQuiz: (category: string) => void;
}

export function KanjiDetailDialog({
  kanji,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onRecordWriting,
  onStartQuiz,
}: KanjiDetailDialogProps) {
  const [dialogTab, setDialogTab] = useState<"detail" | "writing">("detail");
  const speechAvailable = isSpeechSupported();

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setDialogTab("detail");
      onClose();
    }
  };

  const primaryAudioText = kanji
    ? kanji.quiz_kunyomi || kanji.quiz_onyomi || kanji.character
    : "";

  return (
    <Dialog open={kanji !== null} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        {kanji && (
          <>
            <DialogHeader className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ScriptBadge script="kanji" />
                  <Badge variant="outline">
                    {formatKanjiCategoryLabel(kanji.category)}
                  </Badge>
                  <Badge variant="secondary">
                    {kanji.stroke_count} goresan
                  </Badge>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={!hasPrev}
                    onClick={onPrev}
                    aria-label="Kanji sebelumnya"
                    title="Kanji sebelumnya"
                  >
                    <ChevronLeft className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={!hasNext}
                    onClick={onNext}
                    aria-label="Kanji berikutnya"
                    title="Kanji berikutnya"
                  >
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-3 py-2">
                <div className="flex items-center gap-3">
                  <div className="font-jp flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-2xl font-medium">
                    {kanji.character}
                  </div>
                  <div>
                    <DialogTitle className="text-base leading-tight">
                      {kanji.meaning_id}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5 text-xs">
                      Cara baca, kosakata JLPT N5, asal bentuk &amp; latihan menulis.
                    </DialogDescription>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!speechAvailable || !primaryAudioText}
                  onClick={() => speakJapanese(primaryAudioText)}
                  title={
                    speechAvailable
                      ? `Dengarkan pelafalan ${kanji.character}`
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
                <TabsTrigger value="detail">Detail &amp; Kosakata</TabsTrigger>
                <TabsTrigger value="writing">Latihan Menulis</TabsTrigger>
              </TabsList>

              <TabsContent value="detail" className="mt-3 space-y-4">
                <div className="flex flex-col items-center gap-2 pt-1">
                  <div className="font-jp flex size-24 items-center justify-center rounded-2xl border border-border bg-muted/30 text-6xl font-medium">
                    {kanji.character}
                  </div>
                  <p className="text-xl font-bold tracking-tight">
                    {kanji.meaning_id}
                  </p>
                </div>

                {/* Cara Baca Kun'yomi & On'yomi */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-muted/20 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Kun&apos;yomi (Jepang asli)
                      </span>
                      {kanji.kunyomi_kana && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={!speechAvailable}
                          onClick={() =>
                            speakJapanese(
                              kanji.quiz_kunyomi || kanji.kunyomi_kana
                            )
                          }
                          aria-label="Dengar Kun'yomi"
                        >
                          <Volume2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                    {kanji.kunyomi_kana ? (
                      <div className="mt-1">
                        <p className="font-jp text-lg font-semibold">
                          {kanji.kunyomi_kana}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {kanji.kunyomi_romaji}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Tidak digunakan di N5
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-border bg-muted/20 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        On&apos;yomi (Kata gabung)
                      </span>
                      {kanji.onyomi_kana && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={!speechAvailable}
                          onClick={() =>
                            speakJapanese(
                              kanji.quiz_onyomi || kanji.onyomi_kana
                            )
                          }
                          aria-label="Dengar On'yomi"
                        >
                          <Volume2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                    {kanji.onyomi_kana ? (
                      <div className="mt-1">
                        <p className="font-jp text-lg font-semibold">
                          {kanji.onyomi_kana}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {kanji.onyomi_romaji}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Jarang dipakai di N5
                      </p>
                    )}
                  </div>
                </div>

                {/* Tips Hafalan / Asal Bentuk */}
                {kanji.mnemonic_id && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
                    <div>
                      <p className="font-semibold text-amber-900 dark:text-amber-200">
                        Tips Hafalan &amp; Asal Bentuk
                      </p>
                      <p className="mt-0.5 leading-relaxed text-amber-950/85 dark:text-amber-100/85">
                        {kanji.mnemonic_id}
                      </p>
                    </div>
                  </div>
                )}

                {/* Contoh Kosakata JLPT N5 */}
                {kanji.examples && kanji.examples.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-border bg-muted/15 p-3.5">
                    <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      Contoh Kosakata JLPT N5
                    </p>
                    <div className="space-y-2">
                      {kanji.examples.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-jp text-base font-bold">
                                {ex.word}
                              </span>
                              <span className="font-jp text-sm text-primary">
                                {ex.reading_kana}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">
                                ({ex.reading_romaji})
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {ex.meaning_id}
                            </p>
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={!speechAvailable}
                            onClick={() => speakJapanese(ex.reading_kana)}
                            aria-label={`Dengar kosakata ${ex.word}`}
                            title={`Dengar ${ex.word} (${ex.reading_kana})`}
                          >
                            <Volume2 className="size-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Statistik Akurasi Ujian */}
                <div className="w-full rounded-xl border border-border bg-muted/20 p-3.5">
                  {kanji.stats && kanji.stats.total_attempts > 0 ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          Akurasi Ujian Kanji
                        </span>
                        <span className="font-bold">
                          {kanji.stats.accuracy_percent}%
                        </span>
                      </div>
                      <Progress
                        value={kanji.stats.accuracy_percent}
                        className="h-2"
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Total diuji: {kanji.stats.total_attempts}x</span>
                        <span>
                          Benar {kanji.stats.correct_count} · Salah{" "}
                          {kanji.stats.wrong_count}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-center text-xs text-muted-foreground">
                      Kanji ini belum pernah muncul di ujianmu.
                    </p>
                  )}
                </div>

                {/* Progres Latihan Menulis */}
                <div className="w-full rounded-xl border border-border bg-muted/20 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                      <PenTool className="size-3.5 text-primary" />
                      Progres Latihan Menulis
                    </span>
                    {kanji.writing_progress &&
                      kanji.writing_progress.completed_count > 0 && (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        >
                          Sudah Dilatih
                        </Badge>
                      )}
                  </div>

                  {kanji.writing_progress &&
                  kanji.writing_progress.completed_count > 0 ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg border border-border bg-background px-3 py-2">
                          <p className="text-muted-foreground">Selesai Menulis</p>
                          <p className="mt-0.5 text-base font-bold">
                            {kanji.writing_progress.completed_count}x
                          </p>
                        </div>
                        <div className="rounded-lg border border-border bg-background px-3 py-2">
                          <p className="text-muted-foreground">Tanpa Kesalahan</p>
                          <p className="mt-0.5 text-base font-bold">
                            {kanji.writing_progress.perfect_count}x
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Terakhir dilatih:{" "}
                        {formatDateTimeID(
                          kanji.writing_progress.last_practiced_at
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-1 text-center">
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
                  kana={kanji}
                  nextButtonLabel="Kanji Berikutnya"
                  onGuidedComplete={onRecordWriting}
                  onNextKana={onNext}
                  hasNextKana={hasNext}
                />
              </TabsContent>
            </Tabs>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button variant="ghost" onClick={onClose}>
                Tutup
              </Button>
              <Button
                onClick={() => {
                  const category = kanji.category;
                  onClose();
                  onStartQuiz(category);
                }}
              >
                <PlayCircle className="size-4" />
                Latih Kanji {formatKanjiCategoryLabel(kanji.category)}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
