export interface Point {
  x: number;
  y: number;
}

export interface StrokeMetrics {
  d: string;
  length: number;
  points: Point[];
  start: Point;
  end: Point;
  arrowPos: Point;
  arrowAngleDeg: number;
}

export type StrokeValidationFailureReason =
  | "too_short"
  | "too_long"
  | "wrong_start"
  | "reversed"
  | "off_path";

export type StrokeValidationResult =
  | { valid: true }
  | {
      valid: false;
      reason: StrokeValidationFailureReason;
      message: string;
    };

let hiddenPathEl: SVGPathElement | null = null;

function getHiddenPathElement(): SVGPathElement | null {
  if (typeof document === "undefined") return null;
  if (hiddenPathEl && hiddenPathEl.isConnected) return hiddenPathEl;

  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 109 109");
  svg.style.position = "fixed";
  svg.style.width = "0";
  svg.style.height = "0";
  svg.style.opacity = "0";
  svg.style.pointerEvents = "none";
  svg.style.overflow = "hidden";

  const path = document.createElementNS(svgNs, "path");
  svg.appendChild(path);
  document.body.appendChild(svg);

  hiddenPathEl = path;
  return hiddenPathEl;
}

export function distanceBetween(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function polylineLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceBetween(points[i - 1], points[i]);
  }
  return total;
}

export function resamplePolyline(points: Point[], sampleCount = 32): Point[] {
  if (points.length === 0) return [];
  if (sampleCount <= 1 || points.length === 1) {
    return Array.from({ length: Math.max(1, sampleCount) }, () => ({
      x: points[0].x,
      y: points[0].y,
    }));
  }

  const cumulative: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    cumulative.push(cumulative[i - 1] + distanceBetween(points[i - 1], points[i]));
  }
  const totalLength = cumulative[cumulative.length - 1];
  if (totalLength < 1e-6) {
    return Array.from({ length: sampleCount }, () => ({
      x: points[0].x,
      y: points[0].y,
    }));
  }

  const sampled: Point[] = [];
  let segIdx = 0;
  for (let s = 0; s < sampleCount; s++) {
    const targetDist = (s / (sampleCount - 1)) * totalLength;
    while (segIdx < cumulative.length - 2 && cumulative[segIdx + 1] < targetDist) {
      segIdx++;
    }
    const segStart = cumulative[segIdx];
    const segEnd = cumulative[segIdx + 1];
    const segLen = segEnd - segStart;
    const t = segLen > 1e-6 ? (targetDist - segStart) / segLen : 0;
    const p1 = points[segIdx];
    const p2 = points[segIdx + 1];
    sampled.push({
      x: p1.x + (p2.x - p1.x) * t,
      y: p1.y + (p2.y - p1.y) * t,
    });
  }
  return sampled;
}

function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

export function pointsToSmoothSvgPath(points: Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const x = roundCoord(points[0].x);
    const y = roundCoord(points[0].y);
    return `M${x},${y}L${x},${y}`;
  }
  if (points.length === 2) {
    return `M${roundCoord(points[0].x)},${roundCoord(points[0].y)}L${roundCoord(
      points[1].x
    )},${roundCoord(points[1].y)}`;
  }

  const parts: string[] = [
    `M${roundCoord(points[0].x)},${roundCoord(points[0].y)}`,
  ];

  for (let i = 1; i < points.length - 1; i++) {
    const ctrl = points[i];
    const next = points[i + 1];
    const midX = roundCoord((ctrl.x + next.x) / 2);
    const midY = roundCoord((ctrl.y + next.y) / 2);
    parts.push(`Q${roundCoord(ctrl.x)},${roundCoord(ctrl.y)} ${midX},${midY}`);
  }

  const last = points[points.length - 1];
  parts.push(`L${roundCoord(last.x)},${roundCoord(last.y)}`);
  return parts.join("");
}

export function measureSvgPath(d: string, sampleCount = 32): StrokeMetrics {
  const pathEl = getHiddenPathElement();
  if (!pathEl) {
    const fallback: Point = { x: 54.5, y: 54.5 };
    return {
      d,
      length: 1,
      points: Array.from({ length: sampleCount }, () => fallback),
      start: fallback,
      end: fallback,
      arrowPos: fallback,
      arrowAngleDeg: 0,
    };
  }

  pathEl.setAttribute("d", d);
  const length = pathEl.getTotalLength();

  const points: Point[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const dist = sampleCount > 1 ? (i / (sampleCount - 1)) * length : 0;
    const pt = pathEl.getPointAtLength(dist);
    points.push({ x: pt.x, y: pt.y });
  }

  const start = points[0] ?? { x: 0, y: 0 };
  const end = points[points.length - 1] ?? start;

  const arrowDist = Math.min(
    Math.max(length * 0.22, 6),
    Math.min(14, length * 0.85)
  );
  const arrowPt = pathEl.getPointAtLength(arrowDist);
  const prevDist = Math.max(0, arrowDist - Math.min(2.5, length * 0.2));
  const prevPt = pathEl.getPointAtLength(prevDist);

  let dx = arrowPt.x - prevPt.x;
  let dy = arrowPt.y - prevPt.y;
  if (Math.hypot(dx, dy) < 1e-4 && length > 1e-4) {
    const aheadPt = pathEl.getPointAtLength(Math.min(length, arrowDist + 1.5));
    dx = aheadPt.x - start.x;
    dy = aheadPt.y - start.y;
  }

  const arrowAngleDeg =
    Math.hypot(dx, dy) >= 1e-4 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0;

  return {
    d,
    length,
    points,
    start,
    end,
    arrowPos: { x: arrowPt.x, y: arrowPt.y },
    arrowAngleDeg,
  };
}

export function getPointAlongMetrics(
  metrics: StrokeMetrics,
  progress: number
): Point {
  const clamped = Math.max(0, Math.min(1, progress));
  const pts = metrics.points;
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0];

  const scaled = clamped * (pts.length - 1);
  const idx = Math.floor(scaled);
  const nextIdx = Math.min(pts.length - 1, idx + 1);
  const frac = scaled - idx;
  return {
    x: pts[idx].x + (pts[nextIdx].x - pts[idx].x) * frac,
    y: pts[idx].y + (pts[nextIdx].y - pts[idx].y) * frac,
  };
}

export function validateGuidedStroke(
  userPoints: Point[],
  ref: StrokeMetrics,
  strokeNumber: number
): StrokeValidationResult {
  if (userPoints.length < 2) {
    return {
      valid: false,
      reason: "too_short",
      message: "Goresan terlalu pendek, tarik sampai ujung garis.",
    };
  }

  const userLen = polylineLength(userPoints);
  if (userLen < Math.max(5, ref.length * 0.35)) {
    return {
      valid: false,
      reason: "too_short",
      message: "Goresan terlalu pendek, tarik sampai ujung garis.",
    };
  }

  if (userLen > Math.max(ref.length * 2.4, ref.length + 45)) {
    return {
      valid: false,
      reason: "too_long",
      message: "Goresan terlalu panjang, coba ikuti bentuk hurufnya.",
    };
  }

  const sampleCount = ref.points.length;
  const userSampled = resamplePolyline(userPoints, sampleCount);

  const startDist = distanceBetween(userSampled[0], ref.start);
  const endDist = distanceBetween(userSampled[sampleCount - 1], ref.end);

  let sumForward = 0;
  let maxForward = 0;
  let sumReversed = 0;

  for (let i = 0; i < sampleCount; i++) {
    const fDist = distanceBetween(userSampled[i], ref.points[i]);
    sumForward += fDist;
    if (fDist > maxForward) {
      maxForward = fDist;
    }

    const rDist = distanceBetween(
      userSampled[i],
      ref.points[sampleCount - 1 - i]
    );
    sumReversed += rDist;
  }

  const avgForward = sumForward / sampleCount;
  const avgReversed = sumReversed / sampleCount;

  if (avgReversed + 2 < avgForward) {
    return {
      valid: false,
      reason: "reversed",
      message: `Arah goresan terbalik! Mulai dari titik ${strokeNumber} dan ikuti panah.`,
    };
  }

  if (ref.length < 22) {
    const uDx = userSampled[sampleCount - 1].x - userSampled[0].x;
    const uDy = userSampled[sampleCount - 1].y - userSampled[0].y;
    const rDx = ref.end.x - ref.start.x;
    const rDy = ref.end.y - ref.start.y;
    const uMag = Math.hypot(uDx, uDy);
    const rMag = Math.hypot(rDx, rDy);

    if (uMag > 0.001 && rMag > 0.001) {
      const cosSim = (uDx * rDx + uDy * rDy) / (uMag * rMag);
      if (cosSim < 0.2) {
        return {
          valid: false,
          reason: "reversed",
          message: `Arah goresan terbalik! Mulai dari titik ${strokeNumber} dan ikuti panah.`,
        };
      }
    }
  }

  if (startDist > 22) {
    return {
      valid: false,
      reason: "wrong_start",
      message: `Mulai goresan dari titik bernomor ${strokeNumber}.`,
    };
  }

  if (endDist > 26 || avgForward > 20 || maxForward > 36) {
    return {
      valid: false,
      reason: "off_path",
      message: `Coba ikuti alur goresan ke-${strokeNumber} lebih dekat lagi.`,
    };
  }

  return { valid: true };
}
