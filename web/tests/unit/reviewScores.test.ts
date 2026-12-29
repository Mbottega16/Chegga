// Per-game review scores (reviewInsights.ts's reviewScoresPerGame), the phase
// scores a skill snapshot stores, and the rule that snapshots from the old
// centipawn formula are never compared with the new ones.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildReview } from "../../src/gameReview";
import { MIN_GAMES_FOR_PHASE_SCORE, meanAccuracy, phaseScoresFromReviews, reviewScoresPerGame, summarizeGame, type GameScore } from "../../src/reviewInsights";
import { sameScaleAsLatest } from "../../src/skillProfile";
import type { GameRecord, MoveAnalysisRecord, SkillSnapshotRecord } from "../../src/db";

const demo = JSON.parse(readFileSync(new URL("../../public/demo-data.json", import.meta.url), "utf8")) as {
  games: GameRecord[];
  moveAnalysis: MoveAnalysisRecord[];
};
const games = demo.games.filter((g) => g.analyzed);
const reviewOf = (g: GameRecord) =>
  buildReview(g.pgn, demo.moveAnalysis.filter((m) => m.gameId === g.chessComUuid), g.userColor, g.chessComUuid);

describe("reviewScoresPerGame", () => {
  it("gives each game the accuracy and phase scores its review screen shows, oldest first", () => {
    const scores = reviewScoresPerGame([...games].reverse(), demo.moveAnalysis);
    expect(scores.length).toBe(games.length);
    for (let i = 1; i < scores.length; i++) expect(scores[i].endTime).toBeGreaterThanOrEqual(scores[i - 1].endTime);
    for (const g of games) {
      const review = reviewOf(g);
      const side = summarizeGame(review)[review.humanColor];
      const got = scores.find((s) => s.gameId === g.chessComUuid)!;
      expect(got.accuracy).toBe(side.accuracy);
      expect(got.phases).toEqual(side.phases);
      expect(got.endTime).toBe(g.endTime);
    }
  }, 15_000);

  it("the mean of the per-game scores is the number Insights prints", () => {
    const scores = reviewScoresPerGame(games, demo.moveAnalysis);
    const got = meanAccuracy(scores)!;
    expect(got.games).toBe(scores.length);
    expect(got.accuracy).toBeCloseTo(scores.reduce((a, s) => a + s.accuracy, 0) / scores.length, 9);
    expect(meanAccuracy([])).toBeUndefined();
  });
});

describe("phaseScoresFromReviews", () => {
  const score = (id: string, phases: GameScore["phases"]): GameScore => ({ gameId: id, endTime: 1, accuracy: 80, phases });

  it("a phase's score is the mean of the games' review scores for that phase", () => {
    const scores = reviewScoresPerGame(games, demo.moveAnalysis);
    const got = phaseScoresFromReviews(scores);
    for (const phase of ["opening", "middlegame", "endgame"] as const) {
      const values = scores.map((s) => s.phases[phase]).filter((v): v is number => v !== undefined);
      if (values.length >= MIN_GAMES_FOR_PHASE_SCORE) expect(got[phase]).toBeCloseTo(values.reduce((a, b) => a + b, 0) / values.length, 9);
      else expect(got[phase]).toBeUndefined();
    }
    expect(Object.keys(got).length).toBeGreaterThan(0);
  });

  it("leaves a phase out until enough games reached it", () => {
    const few = [score("a", { opening: 90, endgame: 70 }), score("b", { opening: 80, endgame: 60 }), score("c", { opening: 70 })];
    expect(phaseScoresFromReviews(few)).toEqual({ opening: 80 });
    expect(phaseScoresFromReviews([])).toEqual({});
  });
});

describe("sameScaleAsLatest", () => {
  const snap = (day: string, scale?: "review"): SkillSnapshotRecord => ({
    username: "u",
    dateStamp: day,
    timestamp: Date.parse(day),
    scores: { opening: 70 },
    scale,
    gamesAnalyzed: 5,
  });

  it("drops old-formula snapshots once a review-scale one is the latest", () => {
    const got = sameScaleAsLatest([snap("2026-12-01"), snap("2026-12-05"), snap("2026-12-08", "review"), snap("2026-12-09", "review")]);
    expect(got.map((s) => s.dateStamp)).toEqual(["2026-12-08", "2026-12-09"]);
  });

  it("keeps old ones together while no review-scale snapshot exists, and handles none", () => {
    expect(sameScaleAsLatest([snap("2026-12-01"), snap("2026-12-05")])).toHaveLength(2);
    expect(sameScaleAsLatest([])).toEqual([]);
  });
});
