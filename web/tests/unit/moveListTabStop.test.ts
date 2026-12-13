// The review's move list is one tab stop, not one per move (48 in a sample
// game): the current move is the stop, and arrow keys move within the list.
import { describe, it, expect } from "vitest";
import { buildReview } from "../../src/gameReview";
import { renderMoveList } from "../../src/reviewBoardView";

const PGN = "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7";
const review = buildReview(PGN, [], "white");

function tabindexes(html: string): number[] {
  return [...html.matchAll(/<button[^>]*class="rml-move[^"]*"[^>]*tabindex="(-?\d)"/g)].map((m) => Number(m[1]));
}

describe("renderMoveList tab stop", () => {
  it("has one tab stop, on the current move", () => {
    for (const current of [0, 3, review.steps.length - 1]) {
      const stops = tabindexes(renderMoveList(review, current));
      expect(stops).toHaveLength(review.steps.length);
      expect(stops.filter((t) => t === 0)).toHaveLength(1);
      expect(stops[current]).toBe(0);
    }
  });

  it("falls back to the first move when the review is at the start", () => {
    const stops = tabindexes(renderMoveList(review, -1));
    expect(stops[0]).toBe(0);
    expect(stops.filter((t) => t === 0)).toHaveLength(1);
  });
});
