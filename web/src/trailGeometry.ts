// Chegga Web — the shape of a candidate-move trail
//
// A trail runs from a piece's square to the square it should go to. A
// straight line looks like an arrow; a gentle curve reads as a path the piece
// travels, and keeps trails that start on the same square from lying on top
// of each other. Pure geometry in the board's 0-100 viewBox units, so the
// renderer stays small and this can be tested without a DOM.

export interface Point {
  x: number;
  y: number;
}

/** How far the curve bows away from the straight line, as a share of the
 * line's length. Small enough that a short move stays tidy. */
export const TRAIL_BEND = 0.2;

const round = (n: number) => Math.round(n * 100) / 100;

export interface FadeStop {
  offset: number; // 0 = origin square, 1 = destination square
  opacity: number; // share of the trail's own opacity, floor..1
}

/** Opacity along a trail: faint at the origin, full at the destination, with
 * a smoothstep ease so the tail dissolves instead of fading in a straight
 * ramp. `floor` keeps the origin end faintly visible. */
export function trailFadeStops(count = 5, floor = 0.35): FadeStop[] {
  const n = Math.max(2, Math.floor(count));
  const stops: FadeStop[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const eased = t * t * (3 - 2 * t);
    stops.push({ offset: round(t), opacity: round(floor + (1 - floor) * eased) });
  }
  return stops;
}

/** The two control points of the bowed curve from `from` to `to`. Both sit to
 * the left of the direction of travel (on screen, y grows downward). */
export function trailControls(from: Point, to: Point, bend: number = TRAIL_BEND): [Point, Point] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  // Unit normal pointing left of travel.
  const nx = dy / length;
  const ny = -dx / length;
  const offset = Math.hypot(dx, dy) * bend;
  return [
    { x: from.x + dx * 0.25 + nx * offset, y: from.y + dy * 0.25 + ny * offset },
    { x: from.x + dx * 0.75 + nx * offset, y: from.y + dy * 0.75 + ny * offset },
  ];
}

/** An SVG path `d` string: one cubic Bezier from `from` to `to`, a smooth arc
 * with no kink. A zero-length move gives a single point. */
export function trailPath(from: Point, to: Point, bend: number = TRAIL_BEND): string {
  const start = `M${round(from.x)} ${round(from.y)}`;
  if (from.x === to.x && from.y === to.y) return start;
  const [c1, c2] = trailControls(from, to, bend);
  return `${start} C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${round(to.x)} ${round(to.y)}`;
}

const lerp = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Chooses a gentle curve that stays inside the board regardless of orientation,
 * keeping 1-square and edge-hugging moves straight so arrows never bow off-board. */
export function chooseTrailBend(from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len <= 18) return 0; // 1-square orthogonal/diagonal moves read cleanest straight
  const onLeftOrRightEdge = from.x === to.x && (from.x < 10 || from.x > 90);
  const onTopOrBottomEdge = from.y === to.y && (from.y < 10 || from.y > 90);
  if (onLeftOrRightEdge || onTopOrBottomEdge) return 0;

  const nx = dy / len;
  const ny = -dx / len;
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const inside = (b: number) => {
    const px = midX + nx * len * b;
    const py = midY + ny * len * b;
    return px >= 6 && px <= 94 && py >= 6 && py <= 94;
  };
  const gentle = 0.09;
  if (inside(gentle)) return gentle;
  if (inside(-gentle)) return -gentle;
  return 0;
}

export interface SplitTrail {
  shaft: string;
  base: Point;
  tip: Point;
  dx: number;
  dy: number;
}

/** Subdivides the exact curve `(from..to)` via de Casteljau so the arrowhead is
 * collinear with the shaft's tangent at `base` — zero kink or crooked heads. */
export function splitTrail(from: Point, to: Point, headLen: number, bend: number = chooseTrailBend(from, to)): SplitTrail {
  const chord = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  if (bend === 0) {
    const dx = (to.x - from.x) / chord;
    const dy = (to.y - from.y) / chord;
    const tip = { x: to.x + dx * 0.5, y: to.y + dy * 0.5 };
    const actualHead = Math.min(headLen, chord * 0.65);
    const base = { x: tip.x - dx * actualHead, y: tip.y - dy * actualHead };
    return {
      shaft: `M${round(from.x)} ${round(from.y)} L${round(base.x)} ${round(base.y)}`,
      base,
      tip,
      dx,
      dy,
    };
  }
  const [c1, c2] = trailControls(from, to, bend);
  const t = Math.max(0.25, Math.min(0.92, 1 - Math.max(0.5, headLen - 0.5) / chord));
  const q0 = lerp(from, c1, t);
  const q1 = lerp(c1, c2, t);
  const q2 = lerp(c2, to, t);
  const r0 = lerp(q0, q1, t);
  const r1 = lerp(q1, q2, t);
  const base = lerp(r0, r1, t);
  const tLen = Math.hypot(base.x - r0.x, base.y - r0.y) || 1;
  const dx = (base.x - r0.x) / tLen;
  const dy = (base.y - r0.y) / tLen;
  const tip = { x: base.x + dx * headLen, y: base.y + dy * headLen };
  return {
    shaft: `M${round(from.x)} ${round(from.y)} C${round(q0.x)} ${round(q0.y)} ${round(r0.x)} ${round(r0.y)} ${round(base.x)} ${round(base.y)}`,
    base,
    tip,
    dx,
    dy,
  };
}

export interface Box {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
}

const covered = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The center for a `w` by `h` label: the spot nearest `anchor` that stays on
 * the board and covers nothing in `blocked` (pieces, other labels). When every
 * spot covers something, the one covering least. */
export function placeLabel(anchor: Point, w: number, h: number, blocked: Box[]): Point {
  const step = 100 / 32; // a quarter of a square
  const clamp = (v: number, half: number) => Math.min(100 - half - 0.5, Math.max(half + 0.5, v));
  let best: Point = { x: clamp(anchor.x, w / 2), y: clamp(anchor.y, h / 2) };
  let bestScore = Infinity;
  for (let i = -16; i <= 16; i++) {
    for (let j = -16; j <= 16; j++) {
      const x = clamp(anchor.x + i * step, w / 2);
      const y = clamp(anchor.y + j * step, h / 2);
      const box = { x: x - w / 2, y: y - h / 2, w, h };
      const hidden = blocked.reduce((sum, b) => sum + covered(box, b), 0);
      // Covering matters far more than distance; below the square wins a tie.
      const score = hidden * 1000 + Math.hypot(x - anchor.x, y - anchor.y) - (y > anchor.y ? 0.1 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = { x: round(x), y: round(y) };
      }
    }
  }
  return best;
}

/** Board width, in CSS pixels, at which a resting number (2.4 board units
 * tall) is 10 px on screen. Smaller boards scale the number up to stay there. */
const FULL_SIZE_BOARD_PX = 420;
const MAX_GAP_SCALE = 1.45; // beyond this two numbers no longer fit one square
const SQUARE = 100 / 8;

/** How much larger than normal to draw the resting numbers on a board this wide. */
export function gapScale(boardPx: number): number {
  if (!(boardPx > 0)) return 1; // not laid out yet
  return Math.min(MAX_GAP_SCALE, Math.max(1, FULL_SIZE_BOARD_PX / boardPx));
}

export interface GapLabel {
  box: Box;
  /** Set when the words are wider than a square: the width to squeeze them to. */
  textLength?: number;
}

/** Where a move's resting number goes on its destination square: along the
 * bottom edge, or the top (`slot` 0) and bottom (`slot` 1) when two moves land
 * there. Never wider than the square, so neighbours cannot cover each other. */
export function gapLabelBox(to: Point, text: string, scale: number, slot: number | null): GapLabel {
  const h = 3.6 * scale;
  const natural = (text.length * 1.35 + 1.2) * scale;
  const w = Math.min(natural, SQUARE - 0.4);
  // Beside the arrowhead when the square is shared, as far as the square allows.
  const x = to.x - (slot === null ? 0 : Math.min(2.2, SQUARE / 2 - w / 2));
  const bottom = SQUARE / 2 - 0.65 - h / 2;
  const y = slot === null ? to.y + bottom : to.y + (slot === 0 ? -3.5 : 3.5);
  const box = { x: round(x - w / 2), y: round(y - h / 2), w: round(w), h: round(h) };
  return natural > w ? { box, textLength: round(w - 1) } : { box };
}
