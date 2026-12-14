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
