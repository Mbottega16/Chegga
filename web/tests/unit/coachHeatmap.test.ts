import { describe, it, expect } from "vitest";
import {
  buildCandidates,
  buildOverlay,
  formatContinuation,
  isDangerTier,
} from "../../src/candidateMoves";
import { renderCandidateList, renderHeatmapLegend } from "../../src/gameReviewView";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AnalysisLine } from "../../src/engine";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function line(multipv: number, scoreCp: number | undefined, pv: string[]): AnalysisLine {
  return { multipv, depth: 12, scoreCp, pv };
}

const CANDIDATES = buildCandidates(START, [
  line(1, 35, ["e2e4", "e7e5", "g1f3", "b8c6"]),
  line(2, 20, ["d2d4", "d7d5", "c2c4"]),
  line(3, -85, ["a2a3", "e7e5", "e2e4"]),
  line(4, -220, ["g2g4", "e7e5", "f2f3"]),
]);

describe("coach heatmap overlay modes", () => {
  it("hides everything in hidden (ask-first) mode", () => {
    expect(buildOverlay(CANDIDATES, "a2a3", "mistake", null, { mode: "hidden" })).toEqual({
      tints: [],
      arrows: [],
      trails: [],
    });
  });

  it("shows only destination tints in squares (hint) mode", () => {
    const o = buildOverlay(CANDIDATES, "a2a3", "mistake", null, { mode: "squares" });
    expect(o.tints.map((t) => t.square)).toEqual(["e4", "d4"]);
    expect(o.arrows).toEqual([]);
    expect(o.trails).toEqual([]);
  });

  it("includes inaccuracy, mistake, and blunder squares when includeDanger is on", () => {
    expect(isDangerTier("mistake")).toBe(true);
    expect(isDangerTier("blunder")).toBe(true);
    expect(isDangerTier("best")).toBe(false);
    const o = buildOverlay(CANDIDATES, undefined, undefined, null, { includeDanger: true });
    expect(o.tints.map((t) => t.square)).toEqual(["e4", "d4", "a3", "g4"]);
  });

  it("isolates best vs played in compare mode with visible (non-quiet) trails", () => {
    const o = buildOverlay(CANDIDATES, "g2g4", "blunder", null, { mode: "compare" });
    expect(o.tints.map((t) => t.square)).toEqual(["e4", "g4"]);
    expect(o.trails.map((t) => t.to)).toEqual(["e4", "g4"]);
    expect(o.trails.every((t) => !t.quiet)).toBe(true);
  });

  it("formats continuation after the candidate move", () => {
    expect(formatContinuation(CANDIDATES[0], 3)).toBe("…e5 Nf3 Nc6");
    expect(formatContinuation(buildCandidates(START, [line(1, 30, ["e2e4"])])[0])).toBe("");
  });
});

describe("renderCandidateList coach modes", () => {
  it("renders the coach toolbar in all modes", () => {
    const html = renderCandidateList(CANDIDATES, { mode: "hidden" });
    expect(html).toContain("hm-coach-bar");
    expect(html).toContain("Answers hidden");
    expect(html).not.toContain("candidate-chip");
  });

  it("masks grades in squares mode", () => {
    const html = renderCandidateList(CANDIDATES, { mode: "squares", includeDanger: true });
    expect(html).toContain("4 squares shaded without grades or arrows");
    expect(html).not.toContain("candidate-chip");
  });

  it("renders side-by-side Best vs Played in compare mode with explanation", () => {
    const html = renderCandidateList(CANDIDATES, {
      mode: "compare",
      playedUci: "g2g4",
      playedSan: "g4",
      playedTier: "blunder",
      playedExplanation: "Weakens the kingside immediately.",
    });
    expect(html).toContain("hm-compare");
    expect(html).toContain("e4");
    expect(html).toContain("g4");
    expect(html).toContain("Weakens the kingside immediately.");
  });

  it("adapts legend copy for hidden, squares, and compare modes", () => {
    expect(renderHeatmapLegend(["best"], "hidden")).toContain("masked");
    expect(renderHeatmapLegend(["best"], "squares")).toContain("Hint mode");
    expect(renderHeatmapLegend(["best", "blunder"], "compare")).toContain("Comparing");
  });
});

describe("borderless text-free heatmap board", () => {
  it("does not emit dark borders, arrow casings, or floating text labels on the board", () => {
    const src = readFileSync(resolve(__dirname, "../../src/playBoard.ts"), "utf8");
    expect(src).not.toContain("play-candidate-edge");
    expect(src).not.toContain("hm-casing");
    expect(src).not.toContain("hm-played-edge");
    expect(src).not.toContain("hm-gap");
    expect(src).not.toContain("hm-label");
  });
});
