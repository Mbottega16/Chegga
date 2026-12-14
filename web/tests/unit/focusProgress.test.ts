// "Did it move?" (focusProgress.ts): the focus mistake rate since the start
// against before, with the sample in every answer and an 8-game floor.
import { describe, it, expect } from "vitest";
import { FOCUS_MIN_GAMES, SAME_WITHIN, computeFocusProgress } from "../../src/focusProgress";
import type { MoveAnalysisRecord } from "../../src/db";
import { game, move } from "./_factories";

const START = "2026-12-10";
const startSec = new Date(START + "T00:00:00").getTime() / 1000;
const DAY = 86_400;
const focus = { motifId: "fork", startDate: START };

let n = 0;
/** A game of 50 own moves, `forks` of them forks allowed, ending `daysFromStart` days after the start (negative = before). */
function played(daysFromStart: number, forks: number, extra: { other?: number } = {}) {
  n += 1;
  const id = `g${n}`;
  const g = game({ chessComUuid: id, userColor: "white", endTime: startSec + daysFromStart * DAY + 3600 });
  const moves: MoveAnalysisRecord[] = Array.from({ length: 50 }, (_, i) => {
    const kind = i < forks ? "fork" : i < forks + (extra.other ?? 0) ? "pin" : undefined;
    return move({
      gameId: id,
      ply: 1 + i * 2,
      sideToMove: "white",
      classification: kind ? "mistake" : "good",
      centipawnLoss: kind ? 200 : 10,
      blunderTag: kind,
    });
  });
  return { g, moves };
}
function many(count: number, daysFromStart: number, forks: number, extra: { other?: number } = {}) {
  const parts = Array.from({ length: count }, () => played(daysFromStart, forks, extra));
  return { games: parts.map((p) => p.g), moves: parts.flatMap((p) => p.moves) };
}
const join = (...sets: ReturnType<typeof many>[]) => ({ games: sets.flatMap((s) => s.games), moves: sets.flatMap((s) => s.moves) });

describe("computeFocusProgress", () => {
  it("the floor is 8 games: seven since the start is not enough, eight is", () => {
    const before = many(10, -5, 2);
    const seven = join(before, many(7, 2, 1));
    const p7 = computeFocusProgress(focus, seven.games, seven.moves);
    expect(FOCUS_MIN_GAMES).toBe(8);
    expect(p7.verdict).toBe("not_enough");
    expect(p7.since.rate).toBeUndefined();
    expect(p7.text).toBe("Not enough games yet: 7 of 8 analyzed since you started.");

    const eight = join(before, many(8, 2, 1));
    const p8 = computeFocusProgress(focus, eight.games, eight.moves);
    expect(p8.since.rate).toBeDefined();
    expect(p8.verdict).not.toBe("not_enough");
  });

  it("with too few earlier games there is no comparison, and it says how many", () => {
    const set = join(many(5, -3, 2), many(9, 1, 1));
    const p = computeFocusProgress(focus, set.games, set.moves);
    expect(p.verdict).toBe("not_enough");
    expect(p.before.rate).toBeUndefined();
    expect(p.text).toBe("Not enough earlier games to compare: 5 of 8 analyzed before you started (9 since).");
  });

  it("rate is the focus mistakes per 100 of your moves, split by the start date", () => {
    const set = join(many(8, -10, 4), many(8, 3, 1));
    const p = computeFocusProgress(focus, set.games, set.moves);
    expect(p.before).toMatchObject({ games: 8, moves: 400, mistakes: 32 });
    expect(p.since).toMatchObject({ games: 8, moves: 400, mistakes: 8 });
    expect(p.before.rate).toBeCloseTo(8);
    expect(p.since.rate).toBeCloseTo(2);
    expect(p.verdict).toBe("lower");
    expect(p.text).toBe("Down from 8.0 to 2.0 per 100 of your moves (8 analyzed games since you started, 8 before). A small sample: it can be chance.");
  });

  it("says up, and about the same inside the margin", () => {
    const up = join(many(8, -10, 1), many(8, 3, 3));
    expect(computeFocusProgress(focus, up.games, up.moves).verdict).toBe("higher");
    // 1 fork in 50 moves = 2.0 per 100 on both sides; one extra fork over 400 moves is 0.25, inside SAME_WITHIN.
    expect(SAME_WITHIN).toBeGreaterThan(0.25);
    const base = many(8, -10, 1);
    const since = many(8, 3, 1);
    since.moves[10] = { ...since.moves[10], classification: "mistake", blunderTag: "fork" };
    const same = join(base, since);
    const p = computeFocusProgress(focus, same.games, same.moves);
    expect(p.verdict).toBe("same");
    expect(p.text.startsWith("About the same: 2.0 before, 2.3 since")).toBe(true);
  });

  it("counts only the focus motif, only mistakes and blunders, only the focus games' moves", () => {
    const set = join(many(8, -10, 2, { other: 5 }), many(8, 3, 2, { other: 5 }));
    // a fork-tagged move that is not a mistake, and moves from a game that is not in the list
    set.moves.push(move({ gameId: set.games[0].chessComUuid, ply: 201, classification: "good", blunderTag: "fork" }));
    set.moves.push(move({ gameId: "someone-elses", ply: 1, classification: "blunder", blunderTag: "fork" }));
    const p = computeFocusProgress(focus, set.games, set.moves);
    expect(p.before.mistakes).toBe(16);
    expect(p.since.mistakes).toBe(16);
  });

  it("a game that ended the day it began counts as since", () => {
    const g = game({ chessComUuid: "edge", endTime: startSec });
    const p = computeFocusProgress(focus, [g], [move({ gameId: "edge", classification: "mistake", blunderTag: "fork" })]);
    expect(p.since.games).toBe(1);
    expect(p.before.games).toBe(0);
  });

  it("no games at all reads as not enough, not as zero", () => {
    const p = computeFocusProgress(focus, [], []);
    expect(p.verdict).toBe("not_enough");
    expect(p.text).toBe("Not enough games yet: 0 of 8 analyzed since you started.");
  });
});
