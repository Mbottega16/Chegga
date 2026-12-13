// Chegga Web — per-game trend series from stored analysis (player program P5)
//
// Reads reviewScoresPerGame (already sorted oldest-first, computed by the
// review screen's own accuracy formula) and pairs each game with the active
// fortnight focus's mistake rate per 100 of your own moves. Pure: no DOM, no
// storage, no engine.

import type { GameRecord, MoveAnalysisRecord } from "./db";
import type { GameScore } from "./reviewInsights";
import { motifFor } from "./tacticalMotifs";
import type { FocusRecord } from "./focusPlan";
import { FOCUS_MIN_GAMES, computeFocusProgress, type FocusProgress } from "./focusProgress";

export interface TrendPoint {
  gameId: string;
  endTime: number;
  opponent: string;
  result: string;
  accuracy: number;
  ownMoves: number;
  focusMistakes: number;
  focusRatePer100?: number;
}

export interface TrendSeries {
  points: TrendPoint[];
  focusMotifId?: string;
  focusLabel?: string;
  focusStartDate?: string;
  focusProgress?: FocusProgress;
  latestAccuracy?: number;
  meanAccuracy?: number;
  enoughGames: boolean;
  minGames: number;
}

export function buildTrendSeries(
  scores: GameScore[],
  games: GameRecord[],
  ownMoves: MoveAnalysisRecord[],
  focus: FocusRecord | null,
  fallbackMotifId?: string,
): TrendSeries {
  const byGame = new Map(games.map((g) => [g.chessComUuid, g]));
  const movesByGame = new Map<string, MoveAnalysisRecord[]>();
  for (const m of ownMoves) {
    (movesByGame.get(m.gameId) ?? movesByGame.set(m.gameId, []).get(m.gameId)!).push(m);
  }

  const motifId = focus?.motifId ?? fallbackMotifId;
  const focusLabel = motifId ? motifFor(motifId).label : undefined;

  const points: TrendPoint[] = scores.map((s) => {
    const g = byGame.get(s.gameId);
    const opponent = g ? (g.userColor === "white" ? g.blackUsername : g.whiteUsername) : "";
    const result = g?.userResult ?? "";
    const gmMoves = movesByGame.get(s.gameId) ?? [];
    let focusMistakes = 0;
    if (motifId) {
      for (const m of gmMoves) {
        if ((m.classification === "mistake" || m.classification === "blunder") && motifFor(m.blunderTag).id === motifId) {
          focusMistakes += 1;
        }
      }
    }
    const focusRatePer100 = motifId && gmMoves.length > 0 ? (focusMistakes / gmMoves.length) * 100 : undefined;
    return {
      gameId: s.gameId,
      endTime: s.endTime,
      opponent,
      result,
      accuracy: s.accuracy,
      ownMoves: gmMoves.length,
      focusMistakes,
      focusRatePer100,
    };
  });

  const latestAccuracy = points.length ? points[points.length - 1].accuracy : undefined;
  const meanAccuracy = points.length ? points.reduce((a, p) => a + p.accuracy, 0) / points.length : undefined;
  const enoughGames = points.length >= FOCUS_MIN_GAMES;
  const focusProgress = focus ? computeFocusProgress(focus, games, ownMoves) : undefined;

  return {
    points,
    focusMotifId: motifId,
    focusLabel,
    focusStartDate: focus?.startDate,
    focusProgress,
    latestAccuracy,
    meanAccuracy,
    enoughGames,
    minGames: FOCUS_MIN_GAMES,
  };
}
