import { describe, it, expect } from "vitest";
import { computeDifferenceInDifferences } from "../../src/focusProgress";
import { buildCoachDossier, pkLinkForMotif } from "../../src/coachDossier";
import { renderCoachDossier } from "../../src/coachDossierView";
import type { MoveAnalysisRecord } from "../../src/db";
import { game, move } from "./_factories";

const START = "2026-12-10";
const startSec = new Date(START + "T00:00:00").getTime() / 1000;
const DAY = 86_400;

let seq = 0;
function makeGame(daysFromStart: number, forks: number, pins: number, rating = 1400) {
  seq += 1;
  const id = `cg${seq}`;
  const g = game({
    chessComUuid: id,
    userColor: "white",
    whiteRating: rating,
    endTime: startSec + daysFromStart * DAY + 3600,
    timeClass: "rapid",
  });
  const moves: MoveAnalysisRecord[] = Array.from({ length: 40 }, (_, i) => {
    const tag = i < forks ? "fork" : i < forks + pins ? "pin" : undefined;
    return move({
      gameId: id,
      ply: 1 + i * 2,
      sideToMove: "white",
      classification: tag ? "blunder" : "good",
      centipawnLoss: tag ? 300 : 12,
      blunderTag: tag,
    });
  });
  return { g, moves };
}

describe("computeDifferenceInDifferences", () => {
  it("detects when the target motif improves faster than untrained control motifs", () => {
    const before = Array.from({ length: 10 }, () => makeGame(-5, 3, 2));
    const since = Array.from({ length: 10 }, () => makeGame(3, 0, 2));
    const all = [...before, ...since];
    const diff = computeDifferenceInDifferences(
      { motifId: "fork", startDate: START },
      all.map((x) => x.g),
      all.flatMap((x) => x.moves),
    );
    expect(diff.verdict).toBe("outpaced");
    expect(diff.target.before.rate).toBeCloseTo(7.5);
    expect(diff.target.since.rate).toBeCloseTo(0);
    expect(diff.control.deltaPer100).toBeCloseTo(0);
    expect(diff.netDeltaPer100).toBeCloseTo(-7.5);
    expect(diff.netCi95).toBeDefined();
    expect(diff.confidence).toBe("low"); // 10 games < 20 small-sample threshold
  });

  it("reports moved_together when target and control improve by the same amount", () => {
    const before = Array.from({ length: 10 }, () => makeGame(-5, 3, 3));
    const since = Array.from({ length: 10 }, () => makeGame(3, 1, 1));
    const all = [...before, ...since];
    const diff = computeDifferenceInDifferences(
      { motifId: "fork", startDate: START },
      all.map((x) => x.g),
      all.flatMap((x) => x.moves),
    );
    expect(diff.verdict).toBe("moved_together");
    expect(diff.netDeltaPer100).toBeCloseTo(0);
  });

  it("returns not_enough when either side is below the 8-game floor", () => {
    const before = Array.from({ length: 4 }, () => makeGame(-5, 2, 1));
    const since = Array.from({ length: 9 }, () => makeGame(3, 1, 1));
    const all = [...before, ...since];
    const diff = computeDifferenceInDifferences(
      { motifId: "fork", startDate: START },
      all.map((x) => x.g),
      all.flatMap((x) => x.moves),
    );
    expect(diff.verdict).toBe("not_enough");
    expect(diff.confidence).toBe("none");
  });
});

describe("buildCoachDossier & renderCoachDossier", () => {
  it("links tactical motifs to PK taxonomy nodes with prerequisites", () => {
    const pk = pkLinkForMotif("fork");
    expect(pk?.node.code).toBe("TC-10-01");
    expect(pk?.prereqs.map((p) => p.code)).toContain("BV-20-02");
  });

  it("ranks leaks by total pawn cost and renders a printable brief", () => {
    const games = [
      ...Array.from({ length: 10 }, () => makeGame(-4, 2, 1, 1380)),
      ...Array.from({ length: 10 }, () => makeGame(4, 0, 1, 1425)),
    ];
    const dossier = buildCoachDossier({
      username: "alex",
      allGames: games.map((x) => x.g),
      analyzedGames: games.map((x) => x.g),
      ownMoves: games.flatMap((x) => x.moves),
      focus: { motifId: "fork", startDate: START },
      flaggedMoments: [
        {
          id: "cg1:1",
          gameId: "cg1",
          ply: 1,
          moveNumber: 1,
          side: "white",
          fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          san: "e4",
          uci: "e2e4",
          classification: "best",
          bestMoveSan: "e4",
          bestMoveUci: "e2e4",
          note: "Great opening choice to discuss.",
          flaggedAt: Date.now(),
          candidates: [{ san: "e4", uci: "e2e4", tier: "best", gapCp: 0, line: ["e4", "e5"] }],
        },
      ],
      now: new Date("2026-12-29T12:00:00Z"),
    });

    expect(dossier.snapshot.trust).toBe("moderate");
    expect(dossier.snapshot.ratingRange).toMatchObject({ min: 1380, max: 1425, latest: 1425 });
    expect(dossier.topLeaks.length).toBeGreaterThanOrEqual(2);
    expect(dossier.proof?.verdict).toBe("outpaced");
    expect(dossier.lessonAgenda.length).toBeGreaterThan(0);

    const html = renderCoachDossier(dossier);
    expect(html).toContain("What costs the most");
    expect(html).toContain("alex");
    expect(html).toContain("Print or save PDF");
    expect(html).not.toMatch(/[A-Z]{2}-\d\d-\d\d/); // skill codes mean nothing to a reader
    expect(html).toContain("All other mistakes");
    expect(html).toContain("Great opening choice to discuss.");
  });
});
