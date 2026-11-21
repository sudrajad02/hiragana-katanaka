import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  Grid2x2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getKanaStrokeData } from "@/data/kanaStrokes";
import { getKanjiStrokeData } from "@/data/kanjiStrokes";
import {
  getPointAlongMetrics,
  measureSvgPath,
  pointsToSmoothSvgPath,
  type Point,
  type StrokeMetrics,
  validateGuidedStroke,
} from "@/lib/strokeGeometry";
import { cn } from "@/lib/utils";

interface KanaWritingPadProps {
  kana: { id: number; character: string };
  onGuidedComplete: (kanaId: number, mistakes: number) => Promise<void> | void;
  onNextKana?: () => void;
  hasNextKana?: boolean;
  nextButtonLabel?: string;
}

type PracticeMode = "guided" | "freehand";
type AnimMode = "idle" | "playing" | "paused";

interface FeedbackState {
  tone: "neutral" | "error" | "success";
  text: string;
}

interface RejectedStroke {
  path: string;
  id: number;
  fading: boolean;
}

const VIEWBOX_SIZE = 109;

function clampBadgeCoord(val: number): number {
  return Math.max(7, Math.min(VIEWBOX_SIZE - 7, val));
}

function getBadgePosition(
  numberPos: [number, number] | undefined,
  fallbackStart: Point
): Point {
  if (!numberPos) {
    return {
      x: clampBadgeCoord(fallbackStart.x),
      y: clampBadgeCoord(fallbackStart.y - 6),
    };
  }
  return {
    x: clampBadgeCoord(numberPos[0] + 2.5),
    y: clampBadgeCoord(numberPos[1] - 2.5),
  };
}

function StrokeArrow({
  x,
  y,
  angleDeg,
  color = "var(--vermilion)",
  opacity = 0.9,
}: {
  x: number;
  y: number;
  angleDeg: number;
  color?: string;
  opacity?: number;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${angleDeg})`}
      opacity={opacity}
      className="pointer-events-none"
    >
      <polygon points="-2.4,-2.3 3.4,0 -2.4,2.3" fill={color} />
    </g>
  );
}

function StrokeNumberBadge({
  x,
  y,
  num,
  active = false,
}: {
  x: number;
  y: number;
  num: number;
  active?: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`} className="pointer-events-none">
      <circle
        r={active ? 5.2 : 4.5}
        fill={active ? "var(--vermilion)" : "var(--card)"}
        stroke={active ? "var(--card)" : "var(--muted-foreground)"}
        strokeWidth={active ? 0.9 : 0.7}
      />
      <text
        x="0"
        y="0.2"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={active ? "5.6" : "5"}
        fontWeight="700"
        fill={active ? "#FFFFFF" : "var(--foreground)"}
      >
        {num}
      </text>
    </g>
  );
}

export function KanaWritingPad({
  kana,
  onGuidedComplete,
  onNextKana,
  hasNextKana = false,
  nextButtonLabel = "Huruf Berikutnya",
}: KanaWritingPadProps) {
  const strokeData = useMemo(
    () => getKanaStrokeData(kana.character) ?? getKanjiStrokeData(kana.character),
    [kana.character]
  );

  const strokeMetrics: StrokeMetrics[] = useMemo(() => {
    if (!strokeData) return [];
    return strokeData.strokes.map((d) => measureSvgPath(d));
  }, [strokeData]);

  const totalStrokes = strokeMetrics.length;

  // Preferences preserved across Prev/Next character switches
  const [mode, setMode] = useState<PracticeMode>("guided");
  const [showGrid, setShowGrid] = useState(true);
  const [hideGuides, setHideGuides] = useState(false);

  // Guided practice state
  const [completedCount, setCompletedCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedOnce, setSavedOnce] = useState(false);
  const [rejectedStroke, setRejectedStroke] = useState<RejectedStroke | null>(
    null
  );
  const [feedback, setFeedback] = useState<FeedbackState>({
    tone: "neutral",
    text: "Tarik goresan ke-1 mulai dari titik bernomor 1.",
  });

  // Freehand practice state
  const [freehandStrokes, setFreehandStrokes] = useState<string[]>([]);

  // Full sequence animation state
  const [animMode, setAnimMode] = useState<AnimMode>("idle");
  const [animStrokeIdx, setAnimStrokeIdx] = useState(0);
  const [animStrokeProgress, setAnimStrokeProgress] = useState(0);

  // Step-by-step inspection state
  const [stepInspectIdx, setStepInspectIdx] = useState<number | null>(null);
  const [stepProgress, setStepProgress] = useState(1);

  // 1-stroke hint animation (triggered on mistake or Hint button)
  const [hintStrokeIndex, setHintStrokeIndex] = useState<number | null>(null);
  const [hintProgress, setHintProgress] = useState(0);

  // Active drawing state
  const svgRef = useRef<SVGSVGElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activePointsRef = useRef<Point[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);

  // Refs for timers/animations cleanup
  const animRafRef = useRef<number | null>(null);
  const animTimeoutRef = useRef<number | null>(null);
  const stepRafRef = useRef<number | null>(null);
  const hintRafRef = useRef<number | null>(null);
  const hintClearTimeoutRef = useRef<number | null>(null);
  const rejectFadeRafRef = useRef<number | null>(null);
  const rejectClearTimeoutRef = useRef<number | null>(null);

  const stopFullAnim = useCallback(() => {
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (animTimeoutRef.current !== null) {
      window.clearTimeout(animTimeoutRef.current);
      animTimeoutRef.current = null;
    }
    setAnimMode("idle");
    setAnimStrokeIdx(0);
    setAnimStrokeProgress(0);
  }, []);

  const stopStepInspect = useCallback(() => {
    if (stepRafRef.current !== null) {
      cancelAnimationFrame(stepRafRef.current);
      stepRafRef.current = null;
    }
    setStepInspectIdx(null);
    setStepProgress(0);
  }, []);

  const stopHintAnim = useCallback(() => {
    if (hintRafRef.current !== null) {
      cancelAnimationFrame(hintRafRef.current);
      hintRafRef.current = null;
    }
    if (hintClearTimeoutRef.current !== null) {
      window.clearTimeout(hintClearTimeoutRef.current);
      hintClearTimeoutRef.current = null;
    }
    setHintStrokeIndex(null);
    setHintProgress(0);
  }, []);

  const clearRejectTimers = useCallback(() => {
    if (rejectFadeRafRef.current !== null) {
      cancelAnimationFrame(rejectFadeRafRef.current);
      rejectFadeRafRef.current = null;
    }
    if (rejectClearTimeoutRef.current !== null) {
      window.clearTimeout(rejectClearTimeoutRef.current);
      rejectClearTimeoutRef.current = null;
    }
    setRejectedStroke(null);
  }, []);

  const resetGuidedState = useCallback(() => {
    setCompletedCount(0);
    setMistakes(0);
    setIsCompleted(false);
    setSavingProgress(false);
    setSaveError(null);
    setSavedOnce(false);
    clearRejectTimers();
    stopHintAnim();
    setFeedback({
      tone: "neutral",
      text: "Tarik goresan ke-1 mulai dari titik bernomor 1.",
    });
  }, [clearRejectTimers, stopHintAnim]);

  // Reset per-character state when switching kana
  useEffect(() => {
    activePointerIdRef.current = null;
    activePointsRef.current = [];
    setActivePath(null);
    setFreehandStrokes([]);
    stopFullAnim();
    stopStepInspect();
    resetGuidedState();

    return () => {
      stopFullAnim();
      stopStepInspect();
      stopHintAnim();
      clearRejectTimers();
    };
  }, [
    kana.id,
    stopFullAnim,
    stopStepInspect,
    resetGuidedState,
    stopHintAnim,
    clearRejectTimers,
  ]);

  // Full sequence animation driver
  useEffect(() => {
    if (animMode !== "playing" || totalStrokes === 0) return;

    const currentStroke = strokeMetrics[animStrokeIdx];
    if (!currentStroke) {
      setAnimMode("idle");
      return;
    }

    const duration = Math.max(450, Math.min(850, currentStroke.length * 7));
    const initialProgress = animStrokeProgress;
    const startTime = performance.now() - initialProgress * duration;

    let cancelled = false;
    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const nextProg = Math.min(1, elapsed / duration);
      setAnimStrokeProgress(nextProg);

      if (nextProg < 1) {
        animRafRef.current = requestAnimationFrame(tick);
      } else {
        animRafRef.current = null;
        if (animStrokeIdx + 1 < totalStrokes) {
          animTimeoutRef.current = window.setTimeout(() => {
            if (!cancelled) {
              setAnimStrokeIdx((idx) => idx + 1);
              setAnimStrokeProgress(0);
            }
          }, 180);
        } else {
          animTimeoutRef.current = window.setTimeout(() => {
            if (!cancelled) {
              setAnimMode("idle");
              setAnimStrokeIdx(0);
              setAnimStrokeProgress(0);
            }
          }, 400);
        }
      }
    };

    animRafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      if (animTimeoutRef.current !== null) {
        window.clearTimeout(animTimeoutRef.current);
        animTimeoutRef.current = null;
      }
    };
    // Only re-trigger on mode/stroke index change, not every frame of animStrokeProgress
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animMode, animStrokeIdx, totalStrokes, strokeMetrics]);

  // Step-by-step single stroke animation
  const triggerStepInspect = useCallback(
    (idx: number) => {
      stopFullAnim();
      stopHintAnim();
      if (stepRafRef.current !== null) {
        cancelAnimationFrame(stepRafRef.current);
        stepRafRef.current = null;
      }

      const metric = strokeMetrics[idx];
      if (!metric) return;

      setStepInspectIdx(idx);
      setStepProgress(0);

      const duration = Math.max(420, Math.min(750, metric.length * 6.5));
      const startTime = performance.now();

      const tick = (now: number) => {
        const prog = Math.min(1, (now - startTime) / duration);
        setStepProgress(prog);
        if (prog < 1) {
          stepRafRef.current = requestAnimationFrame(tick);
        } else {
          stepRafRef.current = null;
        }
      };

      stepRafRef.current = requestAnimationFrame(tick);
    },
    [strokeMetrics, stopFullAnim, stopHintAnim]
  );

  // 1-stroke hint animation
  const triggerHintStroke = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= totalStrokes) return;
      stopHintAnim();

      const metric = strokeMetrics[idx];
      if (!metric) return;

      setHintStrokeIndex(idx);
      setHintProgress(0);

      const duration = Math.max(450, Math.min(750, metric.length * 6.5));
      const startTime = performance.now();

      const tick = (now: number) => {
        const prog = Math.min(1, (now - startTime) / duration);
        setHintProgress(prog);
        if (prog < 1) {
          hintRafRef.current = requestAnimationFrame(tick);
        } else {
          hintRafRef.current = null;
          hintClearTimeoutRef.current = window.setTimeout(() => {
            setHintStrokeIndex(null);
            setHintProgress(0);
          }, 950);
        }
      };

      hintRafRef.current = requestAnimationFrame(tick);
    },
    [strokeMetrics, totalStrokes, stopHintAnim]
  );

  const persistCompletion = useCallback(
    async (mistakeCount: number) => {
      if (savedOnce || savingProgress) return;
      setSavingProgress(true);
      setSaveError(null);
      try {
        await onGuidedComplete(kana.id, mistakeCount);
        setSavedOnce(true);
      } catch (err) {
        setSaveError(
          err instanceof Error
            ? err.message
            : "Gagal menyimpan progres latihan menulis."
        );
      } finally {
        setSavingProgress(false);
      }
    },
    [kana.id, onGuidedComplete, savedOnce, savingProgress]
  );

  const handleTogglePlayAnim = () => {
    if (animMode === "playing") {
      setAnimMode("paused");
      return;
    }
    stopStepInspect();
    stopHintAnim();
    if (animMode === "idle") {
      setAnimStrokeIdx(0);
      setAnimStrokeProgress(0);
    }
    setAnimMode("playing");
  };

  const handleReplayAnim = () => {
    stopStepInspect();
    stopHintAnim();
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (animTimeoutRef.current !== null) {
      window.clearTimeout(animTimeoutRef.current);
      animTimeoutRef.current = null;
    }
    setAnimStrokeIdx(0);
    setAnimStrokeProgress(0);
    setAnimMode("playing");
  };

  const handlePrevStep = () => {
    if (totalStrokes === 0) return;
    if (stepInspectIdx === null) {
      triggerStepInspect(0);
    } else if (stepInspectIdx > 0) {
      triggerStepInspect(stepInspectIdx - 1);
    } else {
      stopStepInspect();
    }
  };

  const handleNextStep = () => {
    if (totalStrokes === 0) return;
    if (stepInspectIdx === null) {
      triggerStepInspect(0);
    } else if (stepInspectIdx + 1 < totalStrokes) {
      triggerStepInspect(stepInspectIdx + 1);
    } else {
      triggerStepInspect(stepInspectIdx);
    }
  };

  const handleModeSwitch = (nextMode: PracticeMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    stopFullAnim();
    stopStepInspect();
    if (nextMode === "guided") {
      resetGuidedState();
    } else {
      setFreehandStrokes([]);
      stopHintAnim();
      clearRejectTimers();
      setFeedback({
        tone: "neutral",
        text: "Mode bebas aktif: tulis bebas di kanvas mengikuti urutan nomor.",
      });
    }
  };

  const toViewBoxPoint = (clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const rawX = ((clientX - rect.left) / rect.width) * VIEWBOX_SIZE;
    const rawY = ((clientY - rect.top) / rect.height) * VIEWBOX_SIZE;
    return {
      x: Math.max(0, Math.min(VIEWBOX_SIZE, rawX)),
      y: Math.max(0, Math.min(VIEWBOX_SIZE, rawY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (mode === "guided" && isCompleted) return;

    const pt = toViewBoxPoint(e.clientX, e.clientY);
    if (!pt) return;

    // Cancel running guide animations immediately so user can draw cleanly
    if (animMode !== "idle") stopFullAnim();
    if (stepInspectIdx !== null) stopStepInspect();
    if (hintStrokeIndex !== null) stopHintAnim();

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    activePointsRef.current = [pt];
    setActivePath(pointsToSmoothSvgPath([pt]));
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const pt = toViewBoxPoint(e.clientX, e.clientY);
    if (!pt) return;

    const pts = activePointsRef.current;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.2) {
      return;
    }

    pts.push(pt);
    setActivePath(pointsToSmoothSvgPath(pts));
  };

  const finishStroke = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    activePointerIdRef.current = null;
    const drawnPoints = activePointsRef.current;
    const drawnPath = pointsToSmoothSvgPath(drawnPoints);
    activePointsRef.current = [];
    setActivePath(null);

    if (drawnPoints.length === 0 || !drawnPath) return;

    if (mode === "freehand") {
      setFreehandStrokes((prev) => [...prev, drawnPath]);
      return;
    }

    // Guided mode validation
    if (isCompleted || completedCount >= totalStrokes) return;

    const expectedMetric = strokeMetrics[completedCount];
    const strokeNumber = completedCount + 1;
    const result = validateGuidedStroke(
      drawnPoints,
      expectedMetric,
      strokeNumber
    );

    if (result.valid) {
      clearRejectTimers();
      const nextCount = completedCount + 1;
      setCompletedCount(nextCount);

      if (nextCount >= totalStrokes) {
        setIsCompleted(true);
        setFeedback({
          tone: "success",
          text:
            mistakes === 0
              ? "Sempurna! Semua goresan benar tanpa kesalahan."
              : `Selesai! Huruf berhasil ditulis (${mistakes} kali coba ulang).`,
        });
        void persistCompletion(mistakes);
      } else {
        setFeedback({
          tone: "success",
          text: `Goresan ${nextCount} tepat! Lanjut ke goresan ${nextCount + 1}.`,
        });
      }
    } else {
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFeedback({
        tone: "error",
        text: result.message,
      });

      clearRejectTimers();
      const rejectId = Date.now();
      setRejectedStroke({ path: drawnPath, id: rejectId, fading: false });
      rejectFadeRafRef.current = requestAnimationFrame(() => {
        rejectFadeRafRef.current = requestAnimationFrame(() => {
          setRejectedStroke((curr) =>
            curr && curr.id === rejectId ? { ...curr, fading: true } : curr
          );
        });
      });
      rejectClearTimeoutRef.current = window.setTimeout(() => {
        setRejectedStroke((curr) => (curr && curr.id === rejectId ? null : curr));
      }, 520);

      triggerHintStroke(completedCount);
    }
  };

  if (!strokeData || totalStrokes === 0) {
    return (
      <div className="rounded-xl border border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
        Data urutan goresan belum tersedia untuk huruf ini.
      </div>
    );
  }

  const isGuideOverlayActive = animMode !== "idle" || stepInspectIdx !== null;
  const activeGuidedIdx =
    mode === "guided" && !isCompleted && completedCount < totalStrokes
      ? completedCount
      : null;

  return (
    <div className="space-y-3">
      {/* Bar Atas: Toggle Mode & Counter Goresan */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg bg-muted p-0.5"
          role="group"
          aria-label="Mode latihan menulis"
        >
          <button
            type="button"
            onClick={() => handleModeSwitch("guided")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-all",
              mode === "guided"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Mode Terpandu
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch("freehand")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-all",
              mode === "freehand"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Mode Bebas
          </button>
        </div>

        <Badge variant="outline" className="font-mono text-xs">
          {mode === "guided"
            ? isCompleted
              ? `Selesai (${totalStrokes}/${totalStrokes})`
              : `Goresan ${completedCount + 1} / ${totalStrokes}`
            : `${totalStrokes} goresan`}
        </Badge>
      </div>

      {/* Bar Kontrol Animasi & Langkah */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/25 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={handleTogglePlayAnim}
          >
            {animMode === "playing" ? (
              <>
                <Pause className="size-3.5" />
                Jeda
              </>
            ) : (
              <>
                <Play className="size-3.5" />
                {animMode === "paused" ? "Lanjutkan" : "Putar Animasi"}
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleReplayAnim}
            title="Putar ulang animasi dari goresan 1"
          >
            <RotateCcw className="size-3.5" />
            Ulang
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            onClick={handlePrevStep}
            aria-label="Langkah goresan sebelumnya"
            title="Langkah sebelumnya"
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <span className="min-w-[4.75rem] text-center text-xs font-medium text-muted-foreground">
            {stepInspectIdx !== null
              ? `Langkah ${stepInspectIdx + 1}/${totalStrokes}`
              : `Langkah 1–${totalStrokes}`}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            onClick={handleNextStep}
            aria-label="Langkah goresan berikutnya"
            title="Langkah berikutnya"
          >
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Kanvas Terpadu */}
      <div className="mx-auto aspect-square w-full max-w-[290px] overflow-hidden rounded-2xl border border-border bg-card shadow-inner">
        <svg
          ref={svgRef}
          viewBox="0 0 109 109"
          className={cn(
            "h-full w-full touch-none select-none",
            mode === "guided" && isCompleted
              ? "cursor-default"
              : "cursor-crosshair"
          )}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label={`Kanvas latihan menulis huruf ${kana.character}`}
        >
          {/* Layer 1: Grid Bantu 4-Kuadran Buku Tulis Jepang */}
          {showGrid && (
            <g className="pointer-events-none text-border">
              <rect
                x="5"
                y="5"
                width="99"
                height="99"
                rx="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.6"
                strokeDasharray="2 3"
                opacity="0.55"
              />
              <line
                x1="54.5"
                y1="2"
                x2="54.5"
                y2="107"
                stroke="currentColor"
                strokeWidth="0.7"
                strokeDasharray="3 3"
              />
              <line
                x1="2"
                y1="54.5"
                x2="107"
                y2="54.5"
                stroke="currentColor"
                strokeWidth="0.7"
                strokeDasharray="3 3"
              />
            </g>
          )}

          {/* Layer 2: Bayangan Huruf (Watermark) */}
          {(!hideGuides || isGuideOverlayActive) && (
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none text-muted-foreground/20"
            >
              {strokeMetrics.map((m, idx) => (
                <path key={`ghost-${idx}`} d={m.d} />
              ))}
            </g>
          )}

          {/* Layer 3A: Mode Putar Animasi Penuh */}
          {animMode !== "idle" && (
            <g className="pointer-events-none">
              {strokeMetrics.map((m, idx) => {
                const badgePos = getBadgePosition(
                  strokeData.numberPositions[idx],
                  m.start
                );
                if (idx < animStrokeIdx) {
                  return (
                    <g key={`anim-done-${idx}`}>
                      <path
                        d={m.d}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-foreground/70"
                      />
                      <StrokeNumberBadge
                        x={badgePos.x}
                        y={badgePos.y}
                        num={idx + 1}
                      />
                    </g>
                  );
                }

                if (idx === animStrokeIdx) {
                  const len = Math.max(1, m.length);
                  const tip = getPointAlongMetrics(m, animStrokeProgress);
                  return (
                    <g key={`anim-curr-${idx}`}>
                      <path
                        d={m.d}
                        fill="none"
                        stroke="var(--vermilion)"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={len}
                        strokeDashoffset={len * (1 - animStrokeProgress)}
                      />
                      <circle cx={tip.x} cy={tip.y} r="3.4" fill="var(--vermilion)" />
                      <StrokeArrow
                        x={m.arrowPos.x}
                        y={m.arrowPos.y}
                        angleDeg={m.arrowAngleDeg}
                      />
                      <StrokeNumberBadge
                        x={badgePos.x}
                        y={badgePos.y}
                        num={idx + 1}
                        active
                      />
                    </g>
                  );
                }

                return (
                  <StrokeNumberBadge
                    key={`anim-wait-${idx}`}
                    x={badgePos.x}
                    y={badgePos.y}
                    num={idx + 1}
                  />
                );
              })}
            </g>
          )}

          {/* Layer 3B: Mode Inspeksi Per Langkah */}
          {animMode === "idle" && stepInspectIdx !== null && (
            <g className="pointer-events-none">
              {strokeMetrics.map((m, idx) => {
                const badgePos = getBadgePosition(
                  strokeData.numberPositions[idx],
                  m.start
                );
                if (idx < stepInspectIdx) {
                  return (
                    <g key={`step-prev-${idx}`}>
                      <path
                        d={m.d}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-foreground/45"
                      />
                      <StrokeNumberBadge
                        x={badgePos.x}
                        y={badgePos.y}
                        num={idx + 1}
                      />
                    </g>
                  );
                }

                if (idx === stepInspectIdx) {
                  const len = Math.max(1, m.length);
                  const tip = getPointAlongMetrics(m, stepProgress);
                  return (
                    <g key={`step-curr-${idx}`}>
                      <path
                        d={m.d}
                        fill="none"
                        stroke="var(--vermilion)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        opacity="0.25"
                      />
                      <path
                        d={m.d}
                        fill="none"
                        stroke="var(--vermilion)"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={len}
                        strokeDashoffset={len * (1 - stepProgress)}
                      />
                      <circle cx={m.start.x} cy={m.start.y} r="4.5" fill="var(--vermilion)" opacity="0.28" />
                      {stepProgress < 1 && (
                        <circle cx={tip.x} cy={tip.y} r="3.2" fill="var(--vermilion)" />
                      )}
                      <StrokeArrow
                        x={m.arrowPos.x}
                        y={m.arrowPos.y}
                        angleDeg={m.arrowAngleDeg}
                      />
                      <StrokeNumberBadge
                        x={badgePos.x}
                        y={badgePos.y}
                        num={idx + 1}
                        active
                      />
                    </g>
                  );
                }

                return (
                  <StrokeNumberBadge
                    key={`step-future-${idx}`}
                    x={badgePos.x}
                    y={badgePos.y}
                    num={idx + 1}
                  />
                );
              })}
            </g>
          )}

          {/* Layer 3C: Mode Terpandu (Latihan Aktif) */}
          {!isGuideOverlayActive && mode === "guided" && (
            <g className="pointer-events-none">
              {/* Goresan yang sudah berhasil (snapped) */}
              {strokeMetrics.slice(0, completedCount).map((m, idx) => (
                <path
                  key={`snapped-${idx}`}
                  d={m.d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-foreground"
                />
              ))}

              {/* Panduan goresan aktif saat ini */}
              {activeGuidedIdx !== null && !hideGuides && (
                <g>
                  {(() => {
                    const m = strokeMetrics[activeGuidedIdx];
                    const badgePos = getBadgePosition(
                      strokeData.numberPositions[activeGuidedIdx],
                      m.start
                    );
                    return (
                      <>
                        <path
                          d={m.d}
                          fill="none"
                          stroke="var(--vermilion)"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity="0.28"
                        />
                        <circle
                          cx={m.start.x}
                          cy={m.start.y}
                          r="6"
                          fill="var(--vermilion)"
                          opacity="0.22"
                          className="animate-pulse"
                        />
                        <circle
                          cx={m.start.x}
                          cy={m.start.y}
                          r="2.6"
                          fill="var(--vermilion)"
                        />
                        <StrokeArrow
                          x={m.arrowPos.x}
                          y={m.arrowPos.y}
                          angleDeg={m.arrowAngleDeg}
                        />
                        <StrokeNumberBadge
                          x={badgePos.x}
                          y={badgePos.y}
                          num={activeGuidedIdx + 1}
                          active
                        />
                      </>
                    );
                  })()}
                </g>
              )}

              {/* Nomor titik mulai untuk goresan berikutnya (ketika panduan aktif) */}
              {activeGuidedIdx !== null &&
                !hideGuides &&
                strokeMetrics.slice(activeGuidedIdx + 1).map((m, offset) => {
                  const realIdx = activeGuidedIdx + 1 + offset;
                  const badgePos = getBadgePosition(
                    strokeData.numberPositions[realIdx],
                    m.start
                  );
                  return (
                    <StrokeNumberBadge
                      key={`upcoming-${realIdx}`}
                      x={badgePos.x}
                      y={badgePos.y}
                      num={realIdx + 1}
                    />
                  );
                })}

              {/* Animasi petunjuk 1 goresan (tetap muncul walau blind mode saat salah / klik Petunjuk) */}
              {hintStrokeIndex !== null && strokeMetrics[hintStrokeIndex] && (
                <g>
                  {(() => {
                    const m = strokeMetrics[hintStrokeIndex];
                    const len = Math.max(1, m.length);
                    const tip = getPointAlongMetrics(m, hintProgress);
                    const badgePos = getBadgePosition(
                      strokeData.numberPositions[hintStrokeIndex],
                      m.start
                    );
                    return (
                      <>
                        <path
                          d={m.d}
                          fill="none"
                          stroke="var(--vermilion)"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={len}
                          strokeDashoffset={len * (1 - hintProgress)}
                          opacity="0.9"
                        />
                        {hintProgress < 1 && (
                          <circle
                            cx={tip.x}
                            cy={tip.y}
                            r="3.4"
                            fill="var(--vermilion)"
                          />
                        )}
                        <StrokeArrow
                          x={m.arrowPos.x}
                          y={m.arrowPos.y}
                          angleDeg={m.arrowAngleDeg}
                        />
                        <StrokeNumberBadge
                          x={badgePos.x}
                          y={badgePos.y}
                          num={hintStrokeIndex + 1}
                          active
                        />
                      </>
                    );
                  })()}
                </g>
              )}

              {/* Goresan salah yang memudar */}
              {rejectedStroke && (
                <path
                  d={rejectedStroke.path}
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={cn(
                    "transition-opacity duration-500",
                    rejectedStroke.fading ? "opacity-0" : "opacity-85"
                  )}
                />
              )}
            </g>
          )}

          {/* Layer 3D: Mode Bebas */}
          {!isGuideOverlayActive && mode === "freehand" && (
            <g className="pointer-events-none">
              {!hideGuides &&
                strokeMetrics.map((m, idx) => {
                  const badgePos = getBadgePosition(
                    strokeData.numberPositions[idx],
                    m.start
                  );
                  return (
                    <g key={`free-guide-${idx}`}>
                      <StrokeArrow
                        x={m.arrowPos.x}
                        y={m.arrowPos.y}
                        angleDeg={m.arrowAngleDeg}
                        opacity={0.75}
                      />
                      <StrokeNumberBadge
                        x={badgePos.x}
                        y={badgePos.y}
                        num={idx + 1}
                      />
                    </g>
                  );
                })}

              {freehandStrokes.map((d, idx) => (
                <path
                  key={`free-ink-${idx}`}
                  d={d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-foreground"
                />
              ))}
            </g>
          )}

          {/* Layer 4: Tinta Aktif Saat Menarik Goresan */}
          {activePath && (
            <path
              d={activePath}
              fill="none"
              stroke="currentColor"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none text-primary"
            />
          )}
        </svg>
      </div>

      {/* Bar Umpan Balik & Banner Selesai */}
      <div
        className={cn(
          "min-h-[3rem] rounded-xl border px-3 py-2 text-xs transition-colors",
          mode === "guided" && isCompleted
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
            : feedback.tone === "error"
              ? "border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200"
              : feedback.tone === "success"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                : "border-border bg-muted/25 text-muted-foreground"
        )}
      >
        {mode === "guided" && isCompleted ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-medium">{feedback.text}</p>
                {savingProgress && (
                  <p className="text-[11px] opacity-80">
                    Menyimpan progres ke akun...
                  </p>
                )}
                {saveError && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">
                    {saveError}{" "}
                    <button
                      type="button"
                      onClick={() => void persistCompletion(mistakes)}
                      className="underline font-medium"
                    >
                      Coba simpan lagi
                    </button>
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={resetGuidedState}
              >
                Tulis Ulang
              </Button>
              {hasNextKana && onNextKana && (
                <Button type="button" size="xs" onClick={onNextKana}>
                  {nextButtonLabel}
                  <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="leading-snug">{feedback.text}</p>
            {stepInspectIdx !== null && (
              <button
                type="button"
                onClick={stopStepInspect}
                className="shrink-0 text-[11px] font-medium text-primary underline"
              >
                Kembali tulis
              </button>
            )}
          </div>
        )}
      </div>

      {/* Toolbar Bawah: Toggle Bantuan & Aksi Kanvas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={showGrid ? "secondary" : "outline"}
            size="xs"
            onClick={() => setShowGrid((v) => !v)}
          >
            <Grid2x2 className="size-3.5" />
            Grid
          </Button>
          <Button
            type="button"
            variant={hideGuides ? "secondary" : "outline"}
            size="xs"
            onClick={() => setHideGuides((v) => !v)}
          >
            {hideGuides ? (
              <Eye className="size-3.5" />
            ) : (
              <EyeOff className="size-3.5" />
            )}
            {hideGuides ? "Tampilkan Panduan" : "Sembunyikan Panduan"}
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          {mode === "guided" ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={isCompleted}
                onClick={() => {
                  stopFullAnim();
                  stopStepInspect();
                  triggerHintStroke(completedCount);
                }}
              >
                <Lightbulb className="size-3.5" />
                Petunjuk
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => {
                  stopFullAnim();
                  stopStepInspect();
                  resetGuidedState();
                }}
              >
                <RotateCcw className="size-3.5" />
                Ulangi
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={freehandStrokes.length === 0}
                onClick={() =>
                  setFreehandStrokes((prev) => prev.slice(0, -1))
                }
              >
                <Undo2 className="size-3.5" />
                Undo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={freehandStrokes.length === 0}
                onClick={() => setFreehandStrokes([])}
              >
                <Eraser className="size-3.5" />
                Hapus
              </Button>
            </>
          )}
        </div>
      </div>

      <p className="text-center text-[10px] text-muted-foreground">
        Data urutan goresan: KanjiVG (CC BY-SA 3.0)
      </p>
    </div>
  );
}
