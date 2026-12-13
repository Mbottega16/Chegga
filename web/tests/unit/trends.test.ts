// Trends over time (trends.ts, trendsView.ts): per-game review accuracy,
// focus mistake rate per 100 moves, 8-game floor, and accessible chart + table.
import { describe, it, expect } from "vitest";
import { buildTrendSeries } from "../../src/trends";
import { renderTrends } from "../../src/trendsView";
import { formatAccuracy, reviewScoresPerGame, summarizeGame } from "../../src/reviewInsights";
import { buildReview } from "../../src/gameReview";
import { FOCUS_MIN_GAMES } from "../../src/focusProgress";
import type { GameRecord, MoveAnalysisRecord } from "../../src/db";
import { game, move } from "./_factories";

const PGN_ONE = `[Event "Test"]
[White "alice"]
[Black "bob"]
[Result "*"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 *`;

let gid = 0;
function makeGameSet(daysFromZero: number, forks: number, loseBig = false) {
  gid += 1;
  const id = `tg-${gid}`;
  const endTime = 1765000000 + daysFromZero * 86_400;
  const g: GameRecord = game({
    chessComUuid: id,
    userColor: "white",
    whiteUsername: "alice",
    blackUsername: `opp-${gid}`,
    endTime,
    pgn: PGN_ONE,
  });
  // 4 white moves (plies 1, 3, 5, 7) and 4 black moves (plies 2, 4, 6, 8)
  const moves: MoveAnalysisRecord[] = [
    move({ gameId: id, ply: 1, sideToMove: "white", san: "e4", uci: "e2e4", classification: forks > 0 ? "mistake" : "good", centipawnLoss: forks > 0 ? 220 : 8, blunderTag: forks > 0 ? "fork" : undefined, evalBeforeCp: 20, evalAfterCp: forks > 0 ? -200 : 12 }),
    move({ gameId: id, ply: 2, sideToMove: "black", san: "e5", uci: "e7e5", classification: "good", centipawnLoss: 5, evalBeforeCp: 12, evalAfterCp: 17 }),
    move({ gameId: id, ply: 3, sideToMove: "white", san: "Nf3", uci: "g1f3", classification: forks > 1 ? "blunder" : "good", centipawnLoss: forks > 1 ? 340 : 6, blunderTag: forks > 1 ? "fork" : undefined, evalBeforeCp: 17, evalAfterCp: forks > 1 ? -323 : 11 }),
    move({ gameId: id, ply: 4, sideToMove: "black", san: "Nc6", uci: "b8c6", classification: "good", centipawnLoss: 5, evalBeforeCp: 11, evalAfterCp: 16 }),
    move({ gameId: id, ply: 5, sideToMove: "white", san: "Bb5", uci: "f1b5", classification: loseBig ? "blunder" : "best", centipawnLoss: loseBig ? 400 : 0, evalBeforeCp: 16, evalAfterCp: loseBig ? -384 : 16 }),
    move({ gameId: id, ply: 6, sideToMove: "black", san: "a6", uci: "a7a6", classification: "good", centipawnLoss: 5, evalBeforeCp: 16, evalAfterCp: 21 }),
    move({ gameId: id, ply: 7, sideToMove: "white", san: "Ba4", uci: "b5a4", classification: "best", centipawnLoss: 0, evalBeforeCp: 21, evalAfterCp: 21 }),
    move({ gameId: id, ply: 8, sideToMove: "black", san: "Nf6", uci: "g8f6", classification: "good", centipawnLoss: 5, evalBeforeCp: 21, evalAfterCp: 26 }),
  ];
  return { g, moves };
}

describe("buildTrendSeries", () => {
  it("orders oldest-first and matches the review screen's accuracy on the latest game", () => {
    const sets = [makeGameSet(3, 1, true), makeGameSet(1, 2), makeGameSet(5, 0)];
    const games = sets.map((s) => s.g);
    const allMoves = sets.flatMap((s) => s.moves);
    const ownMoves = allMoves.filter((m) => m.sideToMove === "white");
    const scores = reviewScoresPerGame(games, allMoves);

    const series = buildTrendSeries(scores, games, ownMoves, { motifId: "fork", startDate: "2025-12-08" });
    expect(series.points.map((p) => p.gameId)).toEqual(["tg-2", "tg-1", "tg-3"]);

    // Latest point must equal summarizeGame's reviewer accuracy for tg-3.
    const latestGame = sets[2];
    const review = buildReview(latestGame.g.pgn, latestGame.moves, latestGame.g.userColor, latestGame.g.chessComUuid);
    const reviewAcc = summarizeGame(review)[review.humanColor].accuracy!;
    expect(series.latestAccuracy).toBeCloseTo(reviewAcc, 6);
    expect(series.points[series.points.length - 1].accuracy).toBeCloseTo(reviewAcc, 6);

    // tg-2 had 2 forks in 4 white moves = 50.0 per 100 moves.
    expect(series.points[0].focusMistakes).toBe(2);
    expect(series.points[0].ownMoves).toBe(4);
    expect(series.points[0].focusRatePer100).toBeCloseTo(50);
    expect(series.points[2].focusRatePer100).toBe(0);
  });

  it("enforces the 8-game floor on enoughGames", () => {
    const seven = Array.from({ length: 7 }, (_, i) => makeGameSet(i, i % 2));
    const s7 = buildTrendSeries(
      reviewScoresPerGame(seven.map((x) => x.g), seven.flatMap((x) => x.moves)),
      seven.map((x) => x.g),
      seven.flatMap((x) => x.moves).filter((m) => m.sideToMove === "white"),
      null,
    );
    expect(FOCUS_MIN_GAMES).toBe(8);
    expect(s7.enoughGames).toBe(false);

    const eight = [...seven, makeGameSet(8, 0)];
    const s8 = buildTrendSeries(
      reviewScoresPerGame(eight.map((x) => x.g), eight.flatMap((x) => x.moves)),
      eight.map((x) => x.g),
      eight.flatMap((x) => x.moves).filter((m) => m.sideToMove === "white"),
      null,
    );
    expect(s8.enoughGames).toBe(true);
  });
});

describe("renderTrends", () => {
  it("renders an accessible chart, a table with caption, and Not enough games yet below 8 games", () => {
    const sets = [makeGameSet(1, 1), makeGameSet(2, 0)];
    const games = sets.map((s) => s.g);
    const allMoves = sets.flatMap((s) => s.moves);
    const ownMoves = allMoves.filter((m) => m.sideToMove === "white");
    const scores = reviewScoresPerGame(games, allMoves);
    const focus = { motifId: "fork", startDate: "2025-12-06" };
    const series = buildTrendSeries(scores, games, ownMoves, focus);

    const html = renderTrends(series, focus);
    const latestAcc = formatAccuracy(series.latestAccuracy!);

    expect(html).toContain("Not enough games yet (2 of 8 analyzed)");
    expect(html).toContain('<svg ');
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="Accuracy over 2 analyzed games:`);
    expect(html).toContain(`data-trend-latest-acc="${latestAcc}"`);
    expect(html).toContain('<table class="trends-table">');
    expect(html).toContain("<caption>Game-by-game accuracy and focus mistake rate, newest first</caption>");
    expect(html).toContain(`${latestAcc}%`);
    expect(html).toContain("data-review-game=");
  });
});
