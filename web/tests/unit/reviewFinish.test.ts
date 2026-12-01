import { describe, it, expect } from "vitest";
import { finishLine, type SideSummary } from "../../src/reviewInsights";

const side = (tally: SideSummary["tally"], graded: number): SideSummary => ({ tally, graded, phases: {} });

describe("finishLine: a finished review ends on what went well", () => {
  it("counts brilliant, best, excellent and good moves against the graded total", () => {
    expect(finishLine(side({ brilliant: 1, best: 4, excellent: 6, good: 7, blunder: 3 }, 24))).toBe(
      "Review complete. 18 of your 24 graded moves were Good or better.",
    );
  });

  it("reads correctly for a single good move", () => {
    expect(finishLine(side({ good: 1, mistake: 2 }, 3))).toBe("Review complete. 1 of your 3 graded moves was Good or better.");
  });

  it("says nothing when there is nothing good to point at", () => {
    expect(finishLine(side({ blunder: 2, mistake: 1 }, 3))).toBe("");
    expect(finishLine(side({}, 0))).toBe("");
  });
});
