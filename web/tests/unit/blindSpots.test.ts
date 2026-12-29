import { describe, expect, it } from "vitest";
import { buildLesson, computeBlindSpots, moveKind, scoreLesson } from "../../src/blindSpots";
import { answerText, renderBlindSpots } from "../../src/blindSpotsView";
import type { MoveAnalysisRecord } from "../../src/db";
import { game, move } from "./_factories";

const g = game({ chessComUuid: "g", userColor: "white" });
let ply = 1;

/** Two of White's moves: the score after the first, and before the second. */
function pair(was: number, now: number, over: Partial<MoveAnalysisRecord>): MoveAnalysisRecord[] {
  ply += 20;
  const base = { gameId: "g", sideToMove: "white" as const };
  return [
    move({ ...base, ply, evalAfterCp: was }),
    move({ ...base, ply: ply + 1, sideToMove: "black", san: "Nd4", uci: "c6d4" }),
    move({ ...base, ply: ply + 2, evalBeforeCp: now, bestMoveSan: "Bg5", bestMoveUci: "c1g5", san: "a3", uci: "a2a3", ...over }),
  ];
}
const chance = (san: string, uci: string, loss: number) => pair(0, 250, { bestMoveSan: san, bestMoveUci: uci, centipawnLoss: loss });
const times = (n: number, make: () => MoveAnalysisRecord[]) => Array.from({ length: n }, make).flat();

describe("move kinds", () => {
  it("sorts by what the eye looks for first", () => {
    expect(moveKind("Rxf7+", "f1f7", "white")).toBe("check");
    expect(moveKind("exd5", "e4d5", "white")).toBe("capture");
    expect(moveKind("Nf3", "d4f3", "white")).toBe("retreat");
    expect(moveKind("Nf4", "d5f4", "black")).toBe("quiet");
    expect(moveKind("Nf6", "d7f6", "black")).toBe("quiet");
    expect(moveKind("Nd7", "f6d7", "black")).toBe("retreat");
    expect(moveKind("O-O", "e1g1", "white")).toBe("quiet");
  });
});

describe("chances noticed", () => {
  it("counts a slip once, as seen or missed, with the opponent's move", () => {
    const s = computeBlindSpots([g], [...chance("Bg5", "c1g5", 0), ...chance("Bg5", "c1g5", 240)]);
    expect([s.chances, s.seen, s.missed.length]).toEqual([2, 1, 1]);
    expect(s.missed[0].last).toEqual({ san: "Nd4", uci: "c6d4" });
  });

  it("does not count a slip when the game was already won or still lost", () => {
    const s = computeBlindSpots([g], [...pair(600, 900, { centipawnLoss: 300 }), ...pair(-900, -500, { centipawnLoss: 300 })]);
    expect(s.chances).toBe(0);
  });

  it("reads scores from Black's side too", () => {
    const b = game({ chessComUuid: "b", userColor: "black" });
    const s = computeBlindSpots([b], [
      move({ gameId: "b", ply: 20, sideToMove: "black", evalAfterCp: 0 }),
      move({ gameId: "b", ply: 22, sideToMove: "black", evalBeforeCp: -300, bestMoveSan: "Nd4", bestMoveUci: "c6d4", centipawnLoss: 300 }),
    ]);
    expect([s.chances, s.seen]).toEqual([1, 0]);
  });

  it("names a blind spot only with enough chances and a clear gap", () => {
    const seen = times(10, () => chance("exd5", "e4d5", 0));
    expect(computeBlindSpots([g], [...seen, ...times(5, () => chance("Qh5+", "d1h5", 300))]).weakest).toBeUndefined();
    expect(computeBlindSpots([g], [...seen, ...times(6, () => chance("Qh5+", "d1h5", 300))]).weakest?.kind).toBe("check");
    expect(computeBlindSpots([g], times(12, () => chance("exd5", "e4d5", 300))).weakest).toBeUndefined();
  });
});

describe("the lesson", () => {
  const calm = () => pair(10, 15, { centipawnLoss: 5 });
  const spots = computeBlindSpots([g], [...times(6, () => chance("Qh5+", "d1h5", 300)), ...times(6, calm)]);

  it("mixes as many calm positions as chances, the same way every time", () => {
    const items = buildLesson(spots, [], "a");
    expect(items.filter((p) => p.chance)).toHaveLength(4);
    expect(items).toHaveLength(8);
    expect(buildLesson(spots, [], "a")).toEqual(items);
  });

  it("leaves used positions for last", () => {
    const first = buildLesson(spots, [], "a");
    const second = buildLesson(spots, first.map((p) => p.id), "b");
    const again = second.filter((p) => first.some((f) => f.id === p.id));
    expect(again).toHaveLength(4); // only two new ones of each sort were left
  });

  it("is not built when one sort is missing: the answer would always be the same", () => {
    expect(buildLesson({ ...spots, calm: [] }, [], "a")).toEqual([]);
  });

  it("scores missed chances and false alarms apart", () => {
    const items = buildLesson(spots, [], "a");
    expect(scoreLesson(items, items.map(() => true), "2026-12-29")).toMatchObject({ chances: 4, seen: 4, calm: 4, falseAlarms: 4 });
    expect(scoreLesson(items, items.map(() => false), "2026-12-29")).toMatchObject({ seen: 0, falseAlarms: 0 });
  });

  it("says what was there, or that nothing was", () => {
    expect(answerText(spots.missed[0])).toBe("There was a chance: Qh5+. In the game, a3 gave up 3.0 pawns.");
    expect(answerText(spots.calm[0])).toContain("Nothing special");
    expect(renderBlindSpots(undefined, [], false)).toContain("invented scores");
  });
});
