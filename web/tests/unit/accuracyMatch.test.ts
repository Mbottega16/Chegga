// One game, one accuracy number: every place that prints the reviewer's
// accuracy for a single game has to agree with the review screen.
import { describe, it, expect } from "vitest";
import { buildReview } from "../../src/gameReview";
import { summarizeGame } from "../../src/reviewInsights";
import { renderGameSummary } from "../../src/reviewBoardView";
import { buildShareCardData, drawShareCard, type ShareCardData } from "../../src/shareCard";
import { buildShareableSummary, buildPostGameReport, renderPostGameReport } from "../../src/postGameReport";
import { move } from "./_factories";

const PGN = `[White "A"]
[Black "B"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6`;

// White throws a level game away on move 3, so the winning-chance score and
// a score made from average centipawn loss land far apart.
const GRADES = [
  move({ ply: 1, san: "e4", sideToMove: "white", classification: "best", centipawnLoss: 0, evalBeforeCp: 20, evalAfterCp: 25 }),
  move({ ply: 2, san: "e5", sideToMove: "black", classification: "best", centipawnLoss: 0, evalAfterCp: 20 }),
  move({ ply: 3, san: "Nf3", sideToMove: "white", classification: "excellent", centipawnLoss: 10, evalAfterCp: 15 }),
  move({ ply: 4, san: "Nc6", sideToMove: "black", classification: "good", centipawnLoss: 20, evalAfterCp: 30 }),
  move({ ply: 5, san: "Bb5", sideToMove: "white", classification: "blunder", centipawnLoss: 400, evalAfterCp: -370 }),
  move({ ply: 6, san: "Nf6", sideToMove: "black", classification: "best", centipawnLoss: 0, evalAfterCp: -370 }),
];

function cardText(data: ShareCardData): string[] {
  const written: string[] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get: (target, key: string) => {
      if (key === "fillText") return (value: string) => written.push(value);
      if (key === "measureText") return () => ({ width: 100 });
      return key in target ? target[key] : () => {};
    },
    set: (target, key: string, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  drawShareCard(ctx, data, 1200, 675);
  return written;
}

/** The number the review screen prints for the reviewer (their column is first). */
function onReviewScreen(html: string): string {
  return /class="rs-acc-num[^"]*">([^<]+)</.exec(html)![1]!;
}

describe("one game shows one accuracy number", () => {
  for (const color of ["white", "black"] as const) {
    it(`review, share card, copied summary and bot report agree (reviewing ${color})`, () => {
      const review = buildReview(PGN, GRADES, color);
      const shown = onReviewScreen(renderGameSummary(review, summarizeGame(review)));
      expect(shown).toMatch(/^\d+\.\d$/);

      expect(cardText(buildShareCardData(review))).toContain(`${shown}%`);
      expect(buildShareableSummary(review)).toContain(`Accuracy: ${shown}% `);
      const report = renderPostGameReport(buildPostGameReport(PGN, GRADES, color));
      expect(report).toContain(`<div class="stat-value">${shown}</div><div class="stat-label">accuracy</div>`);
    });
  }

  it("keeps the decimal on a whole number, as the review does", () => {
    const clean = GRADES.slice(0, 2).map((g) => ({ ...g, evalBeforeCp: 20, evalAfterCp: 20 }));
    const review = buildReview("1. e4 e5", clean, "white");
    expect(onReviewScreen(renderGameSummary(review, summarizeGame(review)))).toBe("100.0");
    expect(cardText(buildShareCardData(review))).toContain("100.0%");
  });

  it("an ungraded game gets no made-up score anywhere", () => {
    const review = buildReview(PGN, [], "white");
    const copy = cardText(buildShareCardData(review));
    expect(copy).toContain("—");
    expect(copy.join("\n")).not.toMatch(/\d%|Average loss/);
    expect(buildShareableSummary(review)).not.toContain("Accuracy:");
    const report = renderPostGameReport(buildPostGameReport(PGN, [], "white"));
    expect(report).toContain(`<div class="stat-value">—</div><div class="stat-label">accuracy</div>`);
  });
});
