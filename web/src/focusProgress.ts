// Chegga Web — did the fortnight's focus move?
//
// Counts how often the focus motif turns up as a mistake or blunder per 100 of
// your own moves, in the games played since the fortnight began and in the
// games before it. Never a number without its sample: below FOCUS_MIN_GAMES
// games on a side there is no rate for that side, just "not enough games yet"
// and how many there are. Plain counting over stored analysis; no engine.

import type { GameRecord, MoveAnalysisRecord } from "./db";
import { motifFor } from "./tacticalMotifs";
import type { FocusRecord } from "./focusPlan";

/** Games a side needs before it gets a rate (owner, 2026-12-09: 8). */
export const FOCUS_MIN_GAMES = 8;
/** A difference smaller than this many per 100 moves reads as "about the same". */
export const SAME_WITHIN = 0.3;
/** Below this many games since the start, the answer carries a "could be chance" note. */
const SMALL_SAMPLE_GAMES = 20;

export interface SideRate {
  games: number;
  moves: number;
  /** Mistakes and blunders of the focus motif. */
  mistakes: number;
  /** Per 100 of your moves; undefined while the side has fewer than FOCUS_MIN_GAMES games. */
  rate?: number;
}

export type FocusVerdict = "not_enough" | "lower" | "higher" | "same";

export interface FocusProgress {
  motifId: string;
  since: SideRate;
  before: SideRate;
  verdict: FocusVerdict;
  /** One plain sentence with the counts in it. */
  text: string;
}

const fmt = (n: number) => n.toFixed(1);

function sideRate(games: GameRecord[], byGame: Map<string, MoveAnalysisRecord[]>, motifId: string): SideRate {
  let moves = 0;
  let mistakes = 0;
  for (const g of games) {
    for (const m of byGame.get(g.chessComUuid) ?? []) {
      moves += 1;
      if ((m.classification === "mistake" || m.classification === "blunder") && motifFor(m.blunderTag).id === motifId) mistakes += 1;
    }
  }
  const enough = games.length >= FOCUS_MIN_GAMES && moves > 0;
  return { games: games.length, moves, mistakes, rate: enough ? (mistakes / moves) * 100 : undefined };
}

/** `games` are the analyzed games, `ownMoves` the player's own moves only. */
export function computeFocusProgress(focus: FocusRecord, games: GameRecord[], ownMoves: MoveAnalysisRecord[]): FocusProgress {
  const startMs = new Date(focus.startDate + "T00:00:00").getTime();
  const byGame = new Map<string, MoveAnalysisRecord[]>();
  for (const m of ownMoves) (byGame.get(m.gameId) ?? byGame.set(m.gameId, []).get(m.gameId)!).push(m);

  const since = sideRate(games.filter((g) => g.endTime * 1000 >= startMs), byGame, focus.motifId);
  const before = sideRate(games.filter((g) => g.endTime * 1000 < startMs), byGame, focus.motifId);

  if (since.rate === undefined) {
    return {
      motifId: focus.motifId,
      since,
      before,
      verdict: "not_enough",
      text: `Not enough games yet: ${since.games} of ${FOCUS_MIN_GAMES} analyzed since you started.`,
    };
  }
  if (before.rate === undefined) {
    return {
      motifId: focus.motifId,
      since,
      before,
      verdict: "not_enough",
      text: `Not enough earlier games to compare: ${before.games} of ${FOCUS_MIN_GAMES} analyzed before you started (${since.games} since).`,
    };
  }
  const diff = since.rate - before.rate;
  const verdict: FocusVerdict = Math.abs(diff) < SAME_WITHIN ? "same" : diff < 0 ? "lower" : "higher";
  const counts = `${since.games} analyzed games since you started, ${before.games} before`;
  const head =
    verdict === "same"
      ? `About the same: ${fmt(before.rate)} before, ${fmt(since.rate)} since, per 100 of your moves`
      : `${verdict === "lower" ? "Down" : "Up"} from ${fmt(before.rate)} to ${fmt(since.rate)} per 100 of your moves`;
  const caution = since.games < SMALL_SAMPLE_GAMES ? " A small sample: it can be chance." : "";
  return { motifId: focus.motifId, since, before, verdict, text: `${head} (${counts}).${caution}` };
}

// --- Difference-in-differences proof (target motif vs. untrained motifs) ---

export type DiffVerdict = "not_enough" | "outpaced" | "moved_together" | "lagged";
export type ConfidenceLevel = "none" | "low" | "moderate" | "high";

export interface RateDelta {
  before: SideRate;
  since: SideRate;
  /** (since.rate - before.rate), mistakes per 100 moves; negative = improved. */
  deltaPer100?: number;
  /** Approximate 95% CI on deltaPer100. */
  ci95?: [number, number];
}

export interface FocusDiffInDiff {
  motifId: string;
  target: RateDelta;
  /** All *other* motifs combined in the exact same games: the player's own baseline. */
  control: RateDelta;
  /** (target.delta - control.delta); negative = target improved faster than untrained motifs. */
  netDeltaPer100?: number;
  /** Approximate 95% CI on netDeltaPer100 (assumes independent Poisson rates). */
  netCi95?: [number, number];
  verdict: DiffVerdict;
  confidence: ConfidenceLevel;
  summary: string;
}

const Z_95 = 1.96;

/** Standard error of a rate (mistakes per 100 moves) using Poisson variance:
 * sqrt(k) / n * 100, with a small continuity floor (0.5) when k = 0 so a zero
 * count never falsely reports zero uncertainty. */
function rateSePer100(s: SideRate): number {
  if (!s.moves) return 0;
  return (Math.sqrt(Math.max(s.mistakes, 0.5)) / s.moves) * 100;
}

function sideRateByPredicate(
  games: GameRecord[],
  byGame: Map<string, MoveAnalysisRecord[]>,
  matches: (m: MoveAnalysisRecord) => boolean,
): SideRate {
  let moves = 0;
  let mistakes = 0;
  for (const g of games) {
    for (const m of byGame.get(g.chessComUuid) ?? []) {
      moves += 1;
      if (matches(m)) mistakes += 1;
    }
  }
  const enough = games.length >= FOCUS_MIN_GAMES && moves > 0;
  return { games: games.length, moves, mistakes, rate: enough ? (mistakes / moves) * 100 : undefined };
}

function deltaFrom(before: SideRate, since: SideRate): RateDelta {
  if (before.rate === undefined || since.rate === undefined) return { before, since };
  const delta = since.rate - before.rate;
  const se = Math.hypot(rateSePer100(before), rateSePer100(since));
  return {
    before,
    since,
    deltaPer100: delta,
    ci95: [delta - Z_95 * se, delta + Z_95 * se],
  };
}

function signed(n: number): string {
  const fixed = Math.abs(n).toFixed(1);
  if (fixed === "0.0") return "0.0";
  return `${n > 0 ? "+" : "−"}${fixed}`;
}

/** Compares the focus motif's before/after change against every *other* motif
 * in the exact same games. Controls for "I just played better this week" by
 * using the player's untrained motifs as the baseline. */
export function computeDifferenceInDifferences(
  focus: FocusRecord,
  games: GameRecord[],
  ownMoves: MoveAnalysisRecord[],
): FocusDiffInDiff {
  const startMs = new Date(focus.startDate + "T00:00:00").getTime();
  const byGame = new Map<string, MoveAnalysisRecord[]>();
  for (const m of ownMoves) (byGame.get(m.gameId) ?? byGame.set(m.gameId, []).get(m.gameId)!).push(m);

  const beforeGames = games.filter((g) => g.endTime * 1000 < startMs);
  const sinceGames = games.filter((g) => g.endTime * 1000 >= startMs);

  const isTarget = (m: MoveAnalysisRecord) =>
    (m.classification === "mistake" || m.classification === "blunder") && motifFor(m.blunderTag).id === focus.motifId;
  const isControl = (m: MoveAnalysisRecord) =>
    (m.classification === "mistake" || m.classification === "blunder") && motifFor(m.blunderTag).id !== focus.motifId;

  const target = deltaFrom(
    sideRateByPredicate(beforeGames, byGame, isTarget),
    sideRateByPredicate(sinceGames, byGame, isTarget),
  );
  const control = deltaFrom(
    sideRateByPredicate(beforeGames, byGame, isControl),
    sideRateByPredicate(sinceGames, byGame, isControl),
  );

  if (target.deltaPer100 === undefined || control.deltaPer100 === undefined) {
    const missingSince = target.since.rate === undefined;
    const summary = missingSince
      ? `Not enough games since ${focus.startDate} to measure impact (${target.since.games} of ${FOCUS_MIN_GAMES}).`
      : `Not enough earlier games to set a baseline (${target.before.games} of ${FOCUS_MIN_GAMES}).`;
    return { motifId: focus.motifId, target, control, verdict: "not_enough", confidence: "none", summary };
  }

  const net = target.deltaPer100 - control.deltaPer100;
  const netSe = Math.hypot(
    rateSePer100(target.before),
    rateSePer100(target.since),
    rateSePer100(control.before),
    rateSePer100(control.since),
  );
  const netCi95: [number, number] = [net - Z_95 * netSe, net + Z_95 * netSe];
  const minGames = Math.min(target.before.games, target.since.games);
  const ciClear = netCi95[1] < 0 || netCi95[0] > 0;
  const confidence: ConfidenceLevel =
    minGames < SMALL_SAMPLE_GAMES ? "low" : ciClear && minGames >= 30 ? "high" : ciClear ? "moderate" : "low";

  let verdict: DiffVerdict;
  if (Math.abs(net) < SAME_WITHIN) verdict = "moved_together";
  else if (net < 0) verdict = "outpaced";
  else verdict = "lagged";

  const tail =
    confidence === "high"
      ? "Clear separation from the control baseline."
      : confidence === "moderate"
        ? "Moderate evidence; keep tracking to confirm."
        : "Small sample or wide range — treat as directional, not proof.";

  const lead =
    verdict === "outpaced"
      ? `Target improved faster than untrained motifs (net ${signed(net)} per 100 moves).`
      : verdict === "lagged"
        ? `Target lagged behind untrained motifs (net ${signed(net)} per 100 moves).`
        : `Target moved in line with untrained motifs (net ${signed(net)} per 100 moves).`;

  const summary = `${lead} Target: ${signed(target.deltaPer100)} (${target.before.rate!.toFixed(1)} → ${target.since.rate!.toFixed(1)}); other motifs: ${signed(control.deltaPer100)} (${control.before.rate!.toFixed(1)} → ${control.since.rate!.toFixed(1)}). ${tail}`;

  return {
    motifId: focus.motifId,
    target,
    control,
    netDeltaPer100: net,
    netCi95,
    verdict,
    confidence,
    summary,
  };
}
