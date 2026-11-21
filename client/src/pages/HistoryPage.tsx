import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  History as HistoryIcon,
  PlayCircle,
  RefreshCw,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError, quizApi } from "@/lib/api";
import {
  formatDateTimeID,
  formatDuration,
  formatKanjiCategoryLabel,
  formatTimerModeLabel,
} from "@/lib/kanaMeta";
import type { HistoryResponse } from "@/types/api";

export function HistoryPage() {
  const navigate = useNavigate();

  const [scriptFilter, setScriptFilter] = useState("all");
  const [quizMode, setQuizMode] = useState("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await quizApi.history({
        script_filter: scriptFilter,
        quiz_mode: quizMode,
        page,
        limit: 10,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat riwayat ujian."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    quizApi
      .history({
        script_filter: scriptFilter,
        quiz_mode: quizMode,
        page,
        limit: 10,
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Gagal memuat riwayat ujian."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scriptFilter, quizMode, page]);

  const handleScriptChange = (value: string) => {
    setLoading(true);
    setScriptFilter(value);
    setPage(1);
  };

  const handleModeChange = (value: string) => {
    setLoading(true);
    setQuizMode(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Riwayat Ujian
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Semua sesi ujian yang pernah kamu kerjakan tersimpan di sini.
          </p>
        </div>

        <Button onClick={() => navigate("/quiz/setup")}>
          <PlayCircle className="size-4" />
          Ujian Baru
        </Button>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Jenis:</span>
            <Select value={scriptFilter} onValueChange={handleScriptChange}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Semua Jenis" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jenis</SelectItem>
                <SelectItem value="hiragana">Hiragana</SelectItem>
                <SelectItem value="katakana">Katakana</SelectItem>
                <SelectItem value="mixed">Campuran</SelectItem>
                <SelectItem value="kanji">Kanji N5</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Mode:</span>
            <Select value={quizMode} onValueChange={handleModeChange}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Semua Mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Mode</SelectItem>
                <SelectItem value="multiple_choice">Pilihan Ganda</SelectItem>
                <SelectItem value="typing">Ketik Romaji</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {data && (
            <span className="ml-auto text-xs text-muted-foreground">
              Total {data.total} ujian ditemukan
            </span>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : error ? (
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <AlertCircle className="size-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button variant="outline" onClick={() => void loadHistory()}>
              <RefreshCw className="size-4" />
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      ) : !data || data.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <HistoryIcon className="size-10 text-muted-foreground" />
            <p className="text-base font-semibold">Belum ada riwayat ujian</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Ubah filter di atas atau mulai ujian baru untuk melihat perkembangan
              hafalanmu.
            </p>
            <Button className="mt-2" onClick={() => navigate("/quiz/setup")}>
              Mulai Ujian Sekarang
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Daftar Sesi Ujian</CardTitle>
            <CardDescription>
              Klik &quot;Pembahasan&quot; untuk meninjau setiap huruf yang salah atau
              benar.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Materi</TableHead>
                    <TableHead>Mode &amp; Arah</TableHead>
                    <TableHead>Hasil</TableHead>
                    <TableHead>Durasi</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((att) => (
                    <TableRow key={att.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTimeID(att.created_at)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ScriptBadge script={att.script_filter} />
                          {att.subject === "kanji" && (
                            <Badge variant="outline" className="text-[11px]">
                              {formatKanjiCategoryLabel(
                                att.kanji_category || "nature"
                              )}
                            </Badge>
                          )}
                          {att.is_weakness_drill && (
                            <Badge variant="secondary" className="text-[11px]">
                              Latih Ulang
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ModeBadge mode={att.quiz_mode} />
                          <DirectionBadge direction={att.direction} />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ScoreBadge score={att.score_percent} />
                          <N5PassBadge score={att.score_percent} compact />
                          <span className="text-xs text-muted-foreground">
                            ({att.correct_count}/{att.total_questions})
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        <span>{formatDuration(att.duration_seconds)}</span>
                        <span className="block text-[10px] opacity-80">
                          {formatTimerModeLabel(att.timer_mode || "countup")}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/results/${att.id}`}>
                            <Eye className="size-3.5" />
                            Pembahasan
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {data.items.map((att) => (
                <div
                  key={att.id}
                  className="space-y-3 rounded-xl border border-border p-4"
                >
                  <div className="flex items-start justify-between gap-2">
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
                    <div className="flex items-center gap-1.5">
                      <ScoreBadge score={att.score_percent} />
                      <N5PassBadge score={att.score_percent} compact />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{formatDateTimeID(att.created_at)}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="size-3" />
                      {formatDuration(att.duration_seconds)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                    <span className="text-xs text-muted-foreground">
                      {att.correct_count} dari {att.total_questions} soal benar
                    </span>
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/results/${att.id}`}>Lihat Pembahasan</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-border/60 pt-4">
              <p className="text-xs text-muted-foreground">
                Halaman {data.page} dari {data.total_pages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                >
                  <ChevronLeft className="size-4" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.total_pages}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.min(data.total_pages, p + 1));
                  }}
                >
                  Berikutnya
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
