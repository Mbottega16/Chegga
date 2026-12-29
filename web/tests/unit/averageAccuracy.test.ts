// The Insights number is the mean of the scores the review screen shows, so
// the two can never tell different stories (they did: 58.7 against 70 to 86
// on the sample games, when Insights used the older centipawn formula).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildReview } from "../../src/gameReview";
import { averageReviewerAccuracy, reviewerAccuracy } from "../../src/reviewInsights";
import { accuracyFromCpLoss } from "../../src/statsInsights";
import { computeProfile } from "../../src/profileService";
import type { GameRecord, MoveAnalysisRecord } from "../../src/db";

const demo = JSON.parse(readFileSync(new URL("../../public/demo-data.json", import.meta.url), "utf8")) as {
  games: GameRecord[];
  moveAnalysis: MoveAnalysisRecord[];
};
const games = demo.games.filter((g) => g.analyzed);
const movesOf = (g: GameRecord) => demo.moveAnalysis.filter((m) => m.gameId === g.chessComUuid);
const reviewScore = (g: GameRecord) => reviewerAccuracy(buildReview(g.pgn, movesOf(g), g.userColor, g.chessComUuid))!;

describe("averageReviewerAccuracy", () => {
  it("is the mean of the per-game review scores, on the sample games", () => {
    const scores = games.map(reviewScore);
    expect(scores.length).toBeGreaterThanOrEqual(5);
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const got = averageReviewerAccuracy(games, demo.moveAnalysis)!;
    expect(got.games).toBe(scores.length);
    expect(got.accuracy).toBeCloseTo(mean, 9);
    expect(got.accuracy).toBeGreaterThanOrEqual(Math.min(...scores));
    expect(got.accuracy).toBeLessThanOrEqual(Math.max(...scores));
  }, 15_000);

  it("does not agree with the centipawn formula it replaces (that was the bug)", () => {
    const own = demo.moveAnalysis.filter((m) => games.find((g) => g.chessComUuid === m.gameId)?.userColor === m.sideToMove);
    const old = accuracyFromCpLoss(computeProfile(games, own).avgCentipawnLoss);
    const got = averageReviewerAccuracy(games, demo.moveAnalysis)!;
    expect(Math.abs(got.accuracy - old)).toBeGreaterThan(5);
  });

  it("leaves out a game with nothing graded and a game whose PGN will not load", () => {
    const [first] = games;
    const ungraded = { ...first, chessComUuid: "no-analysis" };
    const broken = { ...first, chessComUuid: "broken-pgn", pgn: "1. e4 e5 2. Qxz9" };
    const withBoth = averageReviewerAccuracy([first, ungraded, broken], [...movesOf(first), ...movesOf(first).map((m) => ({ ...m, gameId: "broken-pgn" }))])!;
    expect(withBoth.games).toBe(1);
    expect(withBoth.accuracy).toBeCloseTo(reviewScore(first), 9);
  });

  it("is undefined when no game counts", () => {
    expect(averageReviewerAccuracy([], [])).toBeUndefined();
    expect(averageReviewerAccuracy([games[0]], [])).toBeUndefined();
  });
});
