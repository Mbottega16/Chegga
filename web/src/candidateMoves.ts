// Chegga Web — candidate moves for one position, and how to draw them
//
// The best-move heatmap. The engine already supports MultiPV (ranked lines
// per position); the review just never asked for more than the top line.
// This turns one position's ranked lines into candidates -- each with the
// same tier the whole app already uses (engineAnalysis.ts's `classify`, on
// how far the move falls short of the best one) -- and then into what a
// board can draw: a tint on the destination of every strong candidate, and
// a few arrows.
//
// Pure: no DOM, no engine call. candidateAnalysis.ts fetches the lines.

import { Chess, type Square } from "chess.js";
import type { AnalysisLine } from "./engine";
import { classify, cpEquivalent, MATE_SCORE_CP } from "./engineAnalysis";
import { getClassColor } from "./classificationColors";

export interface Candidate {
  rank: number; // 1 = the engine's top choice
  uci: string;
  san: string;
  from: Square;
  to: Square;
  scoreCp: number; // the mover's own view; a mate is a very large number
  mate?: number; // mover-relative moves to mate, when the line is a mate
  gapCp: number; // how far short of the best candidate this one falls
  tier: string; // brilliant / best / excellent / good / inaccuracy / mistake / blunder
  line: string[]; // the engine's line in SAN, starting with this move
}

const LINE_PLIES = 6;

/** The first few moves of an engine line in SAN, stopping at one that does
 * not fit the position. */
function sanLine(fen: string, pv: string[]): string[] {
  const board = new Chess(fen);
  const sans: string[] = [];
  for (const uci of pv.slice(0, LINE_PLIES)) {
    try {
      sans.push(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined }).san);
    } catch {
      break;
    }
  }
  return sans;
}

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** A lightweight "is this a real sacrifice" check -- not a full static-
 * exchange evaluator (this project's blunder-tag heuristics aren't one
 * either, see engineAnalysis.ts). After the candidate move, is the piece
 * that just moved sitting on a square a cheaper enemy piece can capture it
 * on? A queen landing where only a pawn can take it, with the engine still
 * calling it the top line, is the shape of a brilliancy -- an ordinary
 * trade or a safe best move isn't. Applied to the engine's own top
 * candidate in buildCandidates (the heatmap), and, exported, to a move a
 * human actually played once it's already graded "best" (main.ts's live
 * juice and the review's played-move marker) -- never a new stored
 * classification, just a display-time refinement of "best" either way. */
export function isSacrifice(fen: string, uci: string): boolean {
  const board = new Chess(fen);
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const movingPiece = board.get(from);
  if (!movingPiece || movingPiece.type === "k") return false;
  const movingValue = PIECE_VALUES[movingPiece.type];
  const capturedValue = PIECE_VALUES[board.get(to)?.type ?? ""] ?? 0;

  try {
    if (!board.move({ from, to, promotion: uci.slice(4) || undefined })) return false;
  } catch {
    return false;
  }

  // Cheapest enemy piece that can now recapture on the destination square.
  let cheapestRecapture = Infinity;
  for (const reply of board.moves({ verbose: true })) {
    if (reply.to === to && reply.captured) {
      cheapestRecapture = Math.min(cheapestRecapture, PIECE_VALUES[reply.piece]);
    }
  }
  if (cheapestRecapture === Infinity) return false; // nothing can actually take it back

  const materialLostIfTaken = movingValue - capturedValue;
  return materialLostIfTaken >= 2 && cheapestRecapture < movingValue;
}

/** Lines are the engine's own, mover-relative. A line whose first move
 * doesn't parse against `fen` is dropped rather than guessed at. */
export function buildCandidates(fen: string, lines: AnalysisLine[]): Candidate[] {
  const scored: Omit<Candidate, "rank" | "gapCp" | "tier">[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const uci = line.pv[0];
    if (!uci || seen.has(uci)) continue;
    try {
      const board = new Chess(fen);
      const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
      seen.add(uci);
      scored.push({
        uci,
        san: move.san,
        from: move.from,
        to: move.to,
        scoreCp: cpEquivalent(line.scoreCp, line.scoreMate),
        mate: line.scoreMate,
        line: sanLine(fen, line.pv),
      });
    } catch {
      continue;
    }
  }
  scored.sort((a, b) => b.scoreCp - a.scoreCp);
  const bestScore = scored[0]?.scoreCp ?? 0;
  return scored.map((c, i) => {
    const gapCp = Math.max(0, bestScore - c.scoreCp);
    const tier = classify(gapCp);
    // "Brilliant" only ever refines the engine's own top choice -- a
    // sacrifice that merely ties for best isn't the point.
    const brilliant = i === 0 && tier === "best" && isSacrifice(fen, c.uci);
    return { ...c, rank: i + 1, gapCp, tier: brilliant ? "brilliant" : tier };
  });
}

/** "+0.3", "-1.2", "M3" -- the candidate's evaluation from the mover's side. */
export function formatCandidateEval(c: Candidate): string {
  if (c.mate !== undefined) return c.mate > 0 ? `M${c.mate}` : `-M${Math.abs(c.mate)}`;
  const pawns = c.scoreCp / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

/** True when one of this move and the best one forces mate and the other
 * does not, so a count of pawns would be meaningless. */
export function missesMate(c: Candidate): boolean {
  return c.gapCp >= MATE_SCORE_CP / 2;
}

/** What a move gives up against the best one, short enough to sit on a
 * square: "best", "−0.4" (pawns), "no mate", or "−M3" (gets mated in 3). */
export function formatGap(c: Candidate): string {
  if (c.rank === 1) return "best";
  if (c.mate !== undefined && c.mate < 0) return `\u2212M${-c.mate}`;
  if (missesMate(c)) return "no mate";
  const pawns = (c.gapCp / 100).toFixed(1);
  return pawns === "0.0" ? "best" : `\u2212${pawns}`;
}

const LEGEND_ORDER = ["brilliant", "best", "excellent", "good", "inaccuracy", "mistake", "blunder", "miss", "book"];

/** The grades drawn on the board right now, strongest first. */
export function legendTiers(trails: { tier: string }[]): string[] {
  const drawn = new Set(trails.map((t) => t.tier));
  return LEGEND_ORDER.filter((tier) => drawn.has(tier));
}

/** What a tap on `square` should show: the strongest move landing there, the
 * next one on each further tap, then `null` (nothing). `undefined` when no
 * ranked move lands there, so the tap is left alone. */
export function candidateForSquare(
  candidates: Candidate[],
  square: Square,
  currentUci: string | null,
): string | null | undefined {
  const landing = candidates.filter((c) => c.to === square);
  if (!landing.length) return undefined;
  const at = landing.findIndex((c) => c.uci === currentUci);
  return landing[at + 1]?.uci ?? null;
}

export interface OverlayTint {
  square: Square;
  color: string;
  opacity: number;
  tier: string;
}

export interface OverlayArrow {
  from: Square;
  to: Square;
  color: string;
  kind: "best" | "played" | "preview";
}

/** A pulsing from-square-to-square path for one shaded candidate --
 * "where the piece should go," not just the destination tint or the
 * three call-out arrows (best/played/preview). One per shaded candidate,
 * not deduped by destination the way tints are: two different pieces
 * that can both reach the same square are two different real options,
 * and both are worth showing. */
export interface OverlayTrail {
  from: Square;
  to: Square;
  color: string;
  tier: string;
  label?: string; // "Nf3 −0.4"
  gap?: string; // "−0.4", shown on the destination square at rest
  played?: boolean;
  preview?: boolean;
  quiet?: boolean; // its arrow waits until its piece or square is touched
}

export interface CandidateOverlay {
  tints: OverlayTint[];
  arrows: OverlayArrow[];
  trails: OverlayTrail[];
}

/** The move-heatmap display mode for coaching & lessons. */
export type HeatmapMode = "full" | "squares" | "hidden" | "compare";

export interface OverlayOptions {
  /** "full" = normal shading + arrows; "squares" = tints only (hint mode);
   * "hidden" = nothing drawn (ask-first mode); "compare" = only best vs played. */
  mode?: HeatmapMode;
  /** When true, also shade inaccuracy, mistake and blunder destinations so a
   * coach can show which tempting moves drop material. */
  includeDanger?: boolean;
}

// Only moves that are still good get shaded by default: the point is "where can
// I go", not a map of every legal move. Brilliant gets the strongest wash --
// it's the rare, attention-worthy one.
const SHADED_TIERS: Record<string, number> = { brilliant: 0.7, best: 0.62, excellent: 0.5, good: 0.38 };
const DANGER_TIERS: Record<string, number> = { inaccuracy: 0.34, mistake: 0.42, blunder: 0.5 };

const REST_ARROWS = 3;

/** The squares a straight move passes over; none for a knight. */
function squaresBetween(from: Square, to: Square): string[] {
  const files = to.charCodeAt(0) - from.charCodeAt(0);
  const ranks = Number(to[1]) - Number(from[1]);
  if (files && ranks && Math.abs(files) !== Math.abs(ranks)) return [];
  const steps = Math.max(Math.abs(files), Math.abs(ranks));
  return Array.from({ length: Math.max(0, steps - 1) }, (_, i) =>
    String.fromCharCode(from.charCodeAt(0) + Math.sign(files) * (i + 1)) + (Number(from[1]) + Math.sign(ranks) * (i + 1)),
  );
}

export function isShadedTier(tier: string): boolean {
  return tier in SHADED_TIERS;
}

export function isDangerTier(tier: string): boolean {
  return tier in DANGER_TIERS;
}

/** Formats the continuation *after* a candidate move (e.g. "…Bxf2+ Kxf2 Ng4+"),
 * so a coach or student sees why a move wins or drops material. */
export function formatContinuation(c: Candidate, maxPlies = 4): string {
  const rest = c.line.slice(1, 1 + maxPlies);
  if (!rest.length) return "";
  return `…${rest.join(" ")}`;
}

/** What to draw for one position. `playedUci` is the move actually played
 * (drawn in its own tier's color so the gap to the best move is visible);
 * `previewUci` is a candidate the viewer tapped in the list. Colors come
 * from getClassColor, so the colour-blind toggle applies. */
export function buildOverlay(
  candidates: Candidate[],
  playedUci: string | undefined,
  playedTier: string | undefined,
  previewUci?: string | null,
  opts: OverlayOptions = {},
): CandidateOverlay {
  const mode: HeatmapMode = opts.mode ?? "full";
  if (mode === "hidden") return { tints: [], arrows: [], trails: [] };

  const includeDanger = !!opts.includeDanger;
  const best = candidates[0];
  const played = playedUci ? candidates.find((c) => c.uci === playedUci) : undefined;
  const preview = previewUci ? candidates.find((c) => c.uci === previewUci) : undefined;

  const tintOpacity = (tier: string): number | undefined =>
    SHADED_TIERS[tier] ?? (includeDanger ? DANGER_TIERS[tier] : undefined);

  const tints: OverlayTint[] = [];
  const tinted = new Set<string>();
  if (mode === "compare") {
    for (const c of [best, played, preview]) {
      if (!c || tinted.has(c.to)) continue;
      tinted.add(c.to);
      const opacity = SHADED_TIERS[c.tier] ?? DANGER_TIERS[c.tier] ?? 0.42;
      tints.push({ square: c.to, color: getClassColor(c.tier), opacity, tier: c.tier });
    }
    if (playedUci && !played && !tinted.has(playedUci.slice(2, 4))) {
      const tier = playedTier ?? "inaccuracy";
      tints.push({ square: playedUci.slice(2, 4) as Square, color: getClassColor(tier), opacity: 0.42, tier });
    }
  } else {
    for (const c of candidates) {
      const opacity = tintOpacity(c.tier);
      if (opacity === undefined || tinted.has(c.to)) continue; // best-ranked candidate wins a shared destination
      tinted.add(c.to);
      tints.push({ square: c.to, color: getClassColor(c.tier), opacity, tier: c.tier });
    }
  }

  // Hint mode ("squares"): show shaded destination squares only — no arrows,
  // no gaps, no trails — so the coach can ask the student before revealing.
  if (mode === "squares") return { tints, arrows: [], trails: [] };

  const arrows: OverlayArrow[] = [];
  if (best) arrows.push({ from: best.from, to: best.to, color: getClassColor(best.tier), kind: "best" });
  if (playedUci && playedUci !== best?.uci) {
    arrows.push({
      from: playedUci.slice(0, 2) as Square,
      to: playedUci.slice(2, 4) as Square,
      color: getClassColor(playedTier ?? "inaccuracy"),
      kind: "played",
    });
  }
  if (preview && preview.uci !== best?.uci && preview.uci !== playedUci) {
    arrows.push({ from: preview.from, to: preview.to, color: getClassColor(preview.tier), kind: "preview" });
  }

  if (mode === "compare") {
    const compareTrails: OverlayTrail[] = [];
    const seen = new Set<string>();
    for (const c of [best, played, preview]) {
      if (!c || seen.has(c.uci)) continue;
      seen.add(c.uci);
      compareTrails.push({
        from: c.from,
        to: c.to,
        color: getClassColor(c.tier),
        tier: c.tier,
        label: `${c.san} ${formatGap(c)}`,
        gap: formatGap(c),
        ...(c.uci === playedUci ? { played: true } : {}),
        ...(c.uci === previewUci ? { preview: true } : {}),
      });
    }
    if (candidates.length && playedUci && !seen.has(playedUci)) {
      const tier = playedTier ?? "inaccuracy";
      compareTrails.push({
        from: playedUci.slice(0, 2) as Square,
        to: playedUci.slice(2, 4) as Square,
        color: getClassColor(tier),
        tier,
        played: true,
      });
    }
    return { tints, arrows, trails: compareTrails };
  }

  // Every ranked move has an arrow, but at rest only a few are drawn: the best
  // move of each of the three strongest pieces, and the move played. A piece's
  // other moves run along the same line and weak moves are not the answer, so
  // both wait for a touch (the good ones keep their shaded, numbered square).
  const leading = new Set<string>();
  const pieces = new Set<string>();
  for (const c of candidates) {
    if (!isShadedTier(c.tier) || pieces.has(c.from) || leading.size === REST_ARROWS) continue;
    pieces.add(c.from);
    // An arrow that would run across another numbered square waits too.
    if (c !== best && squaresBetween(c.from, c.to).some((s) => tinted.has(s))) continue;
    leading.add(c.uci);
  }
  const trails: OverlayTrail[] = candidates.map((c) => ({
    from: c.from,
    to: c.to,
    color: getClassColor(c.tier),
    tier: c.tier,
    label: `${c.san} ${formatGap(c)}`,
    gap: formatGap(c),
    ...(c.uci === playedUci ? { played: true } : {}),
    ...(c.uci === previewUci ? { preview: true } : {}),
    ...(leading.has(c.uci) || c.uci === playedUci ? {} : { quiet: true }),
  }));
  // The move made in the game is always drawn, even if the engine's short list
  // left it out.
  if (candidates.length && playedUci && !candidates.some((c) => c.uci === playedUci)) {
    const tier = playedTier ?? "inaccuracy";
    trails.push({
      from: playedUci.slice(0, 2) as Square,
      to: playedUci.slice(2, 4) as Square,
      color: getClassColor(tier),
      tier,
      played: true,
    });
  }

  return { tints, arrows, trails };
}

/** Arrows available before the engine has answered: the stored best move
 * and the played move, straight from the grading record. */
export function quickArrows(
  bestUci: string | undefined,
  playedUci: string,
  playedTier: string | undefined,
): OverlayArrow[] {
  const arrows: OverlayArrow[] = [];
  if (bestUci) {
    arrows.push({
      from: bestUci.slice(0, 2) as Square,
      to: bestUci.slice(2, 4) as Square,
      color: getClassColor("best"),
      kind: "best",
    });
  }
  if (playedUci !== bestUci) {
    arrows.push({
      from: playedUci.slice(0, 2) as Square,
      to: playedUci.slice(2, 4) as Square,
      color: getClassColor(playedTier ?? "inaccuracy"),
      kind: "played",
    });
  }
  return arrows;
}
