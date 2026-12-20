// The review heat map's readable parts: what each move gives up (task A2), the
// key under the board (A1), two moves to one square (A3) and tapping a square
// (A4). Pure functions only; the drawing itself is covered in the browser tests.
import { describe, it, expect } from "vitest";
import {
  buildCandidates,
  buildOverlay,
  candidateForSquare,
  formatGap,
  legendTiers,
  missesMate,
} from "../../src/candidateMoves";
import { renderHeatmapLegend } from "../../src/gameReviewView";
import { gapLabelBox, gapScale, placeLabel, type Box } from "../../src/trailGeometry";
import type { AnalysisLine } from "../../src/engine";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function line(multipv: number, scoreCp: number | undefined, pv: string[], scoreMate?: number): AnalysisLine {
  return { multipv, depth: 12, scoreCp, scoreMate, pv };
}

describe("formatGap", () => {
  it("calls the top move best and gives the others' loss in pawns", () => {
    const c = buildCandidates(START, [line(1, 30, ["e2e4"]), line(2, -10, ["d2d4"]), line(3, -150, ["a2a3"])]);
    expect(c.map(formatGap)).toEqual(["best", "−0.4", "−1.8"]);
  });

  it("does not print −0.0 for a move that is level with the best", () => {
    const c = buildCandidates(START, [line(1, 30, ["e2e4"]), line(2, 28, ["d2d4"])]);
    expect(formatGap(c[1])).toBe("best");
  });

  it("says no mate when the best move mates and this one does not", () => {
    const c = buildCandidates(START, [line(1, undefined, ["d2d4"], 3), line(2, 250, ["e2e4"])]);
    expect(missesMate(c[1])).toBe(true);
    expect(formatGap(c[1])).toBe("no mate");
  });

  it("shows being mated as −M and the move count", () => {
    const c = buildCandidates(START, [line(1, 40, ["e2e4"]), line(2, undefined, ["f2f3"], -2)]);
    expect(formatGap(c[1])).toBe("−M2");
  });

  it("is what the arrow label and the resting number show", () => {
    const c = buildCandidates(START, [line(1, 30, ["e2e4"]), line(2, -10, ["d2d4"])]);
    const { trails } = buildOverlay(c, undefined, undefined);
    expect(trails.map((t) => t.gap)).toEqual(["best", "−0.4"]);
    expect(trails[1].label).toBe("d4 −0.4");
  });
});

describe("engine line", () => {
  it("is the line in SAN, starting with the move", () => {
    const [c] = buildCandidates(START, [line(1, 20, ["e2e4", "e7e5", "g1f3"])]);
    expect(c.line).toEqual(["e4", "e5", "Nf3"]);
  });

  it("stops at a move that does not fit, and keeps six moves at most", () => {
    const [bad] = buildCandidates(START, [line(1, 20, ["e2e4", "e7e5", "a1a8", "g1f3"])]);
    expect(bad.line).toEqual(["e4", "e5"]);
    const [long] = buildCandidates(START, [line(1, 20, ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5a4", "g8f6"])]);
    expect(long.line).toHaveLength(6);
  });
});

describe("legendTiers", () => {
  it("lists exactly the grades drawn, strongest first, once each", () => {
    const trails = [{ tier: "mistake" }, { tier: "best" }, { tier: "good" }, { tier: "best" }];
    expect(legendTiers(trails)).toEqual(["best", "good", "mistake"]);
  });

  it("is empty when nothing is drawn", () => {
    expect(legendTiers([])).toEqual([]);
  });
});

describe("renderHeatmapLegend", () => {
  it("has one key per tier given, each with its glyph, plus how to read it", () => {
    const html = renderHeatmapLegend(["best", "blunder"]);
    expect([...html.matchAll(/data-tier="(\w+)"/g)].map((m) => m[1])).toEqual(["best", "blunder"]);
    expect(html).toContain("hm-hint");
  });

  it("shows no keys for no tiers", () => {
    expect(renderHeatmapLegend([])).not.toContain("hm-key");
  });
});

describe("candidateForSquare", () => {
  // White knight d3, bishop f3: Be4, Ne5 and Nf4 each land on their own square.
  const FEN = "4k3/8/8/8/8/3N1B2/8/4K3 w - - 0 1";
  const cands = buildCandidates(FEN, [
    line(1, 50, ["f3e4"]), // Be4
    line(2, 20, ["d3e5"]), // Ne5
    line(3, 10, ["d3f4"]), // Nf4
  ]);

  it("returns undefined when no ranked move lands on the square", () => {
    expect(candidateForSquare(cands, "a1", null)).toBeUndefined();
  });

  it("shows the move landing there on the first tap, then clears on the next", () => {
    expect(candidateForSquare(cands, "e5", null)).toBe("d3e5");
    expect(candidateForSquare(cands, "e5", "d3e5")).toBeNull();
  });

  it("walks through moves that share a square, strongest first", () => {
    const shared = [
      { ...cands[0], uci: "x1", to: "e5" as const },
      { ...cands[1], uci: "x2", to: "e5" as const },
    ];
    expect(candidateForSquare(shared, "e5", null)).toBe("x1");
    expect(candidateForSquare(shared, "e5", "x1")).toBe("x2");
    expect(candidateForSquare(shared, "e5", "x2")).toBeNull();
  });
});

describe("placeLabel", () => {
  const inside = (p: { x: number; y: number }, w: number, h: number) =>
    p.x - w / 2 >= 0 && p.x + w / 2 <= 100 && p.y - h / 2 >= 0 && p.y + h / 2 <= 100;
  const overlap = (a: Box, b: Box) =>
    Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);

  it("stays where it was wanted when nothing is in the way", () => {
    expect(placeLabel({ x: 50, y: 50 }, 14, 4.4, [])).toEqual({ x: 50, y: 50 });
  });

  it("never leaves the board, even from a corner", () => {
    for (const anchor of [{ x: 1, y: 1 }, { x: 99, y: 99 }, { x: 1, y: 99 }, { x: 99, y: 1 }]) {
      expect(inside(placeLabel(anchor, 20, 4.4, []), 20, 4.4)).toBe(true);
    }
  });

  it("moves off a piece it would cover", () => {
    const piece: Box = { x: 45, y: 45, w: 10, h: 10 };
    const spot = placeLabel({ x: 50, y: 50 }, 14, 4.4, [piece]);
    expect(overlap({ x: spot.x - 7, y: spot.y - 2.2, w: 14, h: 4.4 }, piece)).toBe(false);
  });

  it("falls back to the spot covering least when everything is covered", () => {
    const wall: Box = { x: 0, y: 0, w: 100, h: 100 };
    const spot = placeLabel({ x: 50, y: 50 }, 14, 4.4, [wall]);
    expect(inside(spot, 14, 4.4)).toBe(true);
  });
});

describe("gapScale", () => {
  it("leaves a laptop board alone and keeps a phone board's numbers at 10 px", () => {
    expect(gapScale(658)).toBe(1);
    expect(gapScale(420)).toBe(1);
    expect((2.4 * gapScale(298) * 298) / 100).toBeGreaterThanOrEqual(10);
  });

  it("is capped on a tiny board, and 1 before the board is laid out", () => {
    expect(gapScale(120)).toBe(1.45);
    expect(gapScale(0)).toBe(1);
  });
});

describe("gapLabelBox", () => {
  const corner = { x: 6.25, y: 93.75 }; // the center of a1
  const inSquare = (b: Box) => b.x >= 0 && b.x + b.w <= 12.5 && b.y >= 87.5 && b.y + b.h <= 100;

  it("stays inside its own square at every size, so neighbours never meet", () => {
    for (const scale of [1, 1.41, 1.45]) {
      for (const text of ["best", "−0.4", "−10.5", "no mate"]) {
        for (const slot of [null, 0, 1]) {
          expect(inSquare(gapLabelBox(corner, text, scale, slot).box), `${text} ×${scale} slot ${slot}`).toBe(true);
        }
      }
    }
  });

  it("keeps the two numbers on a shared square apart", () => {
    const top = gapLabelBox(corner, "best", 1.45, 0).box;
    const bottom = gapLabelBox(corner, "best", 1.45, 1).box;
    expect(top.y + top.h).toBeLessThanOrEqual(bottom.y);
  });

  it("squeezes only words wider than the square", () => {
    expect(gapLabelBox(corner, "best", 1.45, null).textLength).toBeUndefined();
    expect(gapLabelBox(corner, "no mate", 1, null).textLength).toBeUndefined();
    expect(gapLabelBox(corner, "no mate", 1.41, null).textLength).toBeLessThan(12.5);
  });
});
