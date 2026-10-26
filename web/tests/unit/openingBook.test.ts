import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { loadOpeningTable, lookupOpeningLine, positionKey, type OpeningTable } from "../../src/openingBook";
import { scanGameForMoment, SCAN_DEFAULTS, type EngineLike } from "../../src/tutorialMoment";
import { game } from "./_factories";

// 1. e4 e5 2. Qh5 Nc6 3. Qxe5+?? Nxe5 -- the same fixture as tutorialMoment.test.ts
const PGN = "1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5";

function fensOf(pgn: string): string[] {
  const c = new Chess();
  c.loadPgn(pgn);
  const fens = c.history({ verbose: true }).map((m) => m.before);
  fens.push(c.fen());
  return fens;
}
const FENS = fensOf(PGN);

const table = (positions: OpeningTable["positions"], depth = 12): OpeningTable => ({
  engine: "test",
  depth,
  fromPly: 0,
  toPly: 20,
  positions,
});

// Before 3.Qxe5+ the engine likes Bc4 (+20); after it, Black to move sees +900 with Nxe5.
const BOOK = table({
  [positionKey(FENS[4])]: { cp: 20, best: "f1c4" },
  [positionKey(FENS[5])]: { cp: 900, best: "c6e5" },
});

describe("positionKey", () => {
  it("drops the move counters, so one position is one key", () => {
    expect(positionKey("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1")).toBe("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3");
  });
});

describe("lookupOpeningLine", () => {
  it("answers a stored position in the same shape as a live analysis", () => {
    expect(lookupOpeningLine(BOOK, FENS[4], 12)).toEqual([{ multipv: 1, depth: 12, scoreCp: 20, scoreMate: undefined, pv: ["f1c4"] }]);
  });

  it("returns nothing for a position the table does not have", () => {
    expect(lookupOpeningLine(BOOK, FENS[0], 12)).toBeNull();
  });

  it("ignores a table made at a different depth than the scan's", () => {
    expect(lookupOpeningLine(table(BOOK.positions, 14), FENS[4], 12)).toBeNull();
  });

  it("returns nothing when there is no table", () => {
    expect(lookupOpeningLine(null, FENS[4], 12)).toBeNull();
    expect(lookupOpeningLine(undefined, FENS[4], 12)).toBeNull();
  });
});

describe("loadOpeningTable", () => {
  it("returns the parsed table when the file is there", async () => {
    const fetchFn = (async () => new Response(JSON.stringify(BOOK), { status: 200 })) as typeof fetch;
    expect(await loadOpeningTable(fetchFn)).toEqual(BOOK);
  });

  it("returns nothing when the file is missing or unreachable, so the scan falls back to the engine", async () => {
    expect(await loadOpeningTable((async () => new Response("", { status: 404 })) as typeof fetch)).toBeNull();
    expect(await loadOpeningTable((async () => { throw new TypeError("offline"); }) as typeof fetch)).toBeNull();
  });
});

describe("scanGameForMoment with an opening table", () => {
  const g = game({ pgn: PGN, userColor: "white", blackUsername: "rival" });
  const OPTS = { ...SCAN_DEFAULTS, minPly: 1 };

  // Says "level" to everything, so only a table answer can make a move look like a blunder.
  function quietEngine(calls: string[]): EngineLike {
    return {
      async analyse(fen) {
        calls.push(fen);
        const first = new Chess(fen).moves({ verbose: true })[0];
        return first ? [{ multipv: 1, depth: 12, scoreCp: 0, pv: [first.from + first.to] }] : [];
      },
    };
  }

  it("finds the same moment without asking the engine about the booked positions", async () => {
    const calls: string[] = [];
    const { moment } = await scanGameForMoment(quietEngine(calls), g, { ...OPTS, book: BOOK });
    expect(moment).toMatchObject({ ply: 5, playedSan: "Qxe5+", bestSan: "Bc4", blunderTag: "hung_material" });
    expect(calls).not.toContain(FENS[4]);
    expect(calls).not.toContain(FENS[5]);
  });

  it("does not count booked positions as positions checked", async () => {
    const withBook = await scanGameForMoment(quietEngine([]), g, { ...OPTS, book: BOOK });
    const without = await scanGameForMoment(quietEngine([]), g, OPTS);
    expect(withBook.positionsAnalyzed).toBe(without.positionsAnalyzed - 2);
  });

  it("asks the engine as before when the table is for another depth", async () => {
    const calls: string[] = [];
    await scanGameForMoment(quietEngine(calls), g, { ...OPTS, book: table(BOOK.positions, 14) });
    expect(calls).toContain(FENS[4]);
  });
});

describe("the generated public/opening-evals.json", () => {
  const file = JSON.parse(readFileSync(new URL("../../public/opening-evals.json", import.meta.url), "utf8")) as OpeningTable;

  it("was made at the scan's own depth and plies", () => {
    expect(file.depth).toBe(SCAN_DEFAULTS.depth);
    expect(file.fromPly).toBe(SCAN_DEFAULTS.minPly - 1);
  });

  it("holds legal positions, each with a best move that is legal there", () => {
    const keys = Object.keys(file.positions);
    expect(keys.length).toBeGreaterThan(300);
    for (const key of keys.slice(0, 50)) {
      const chess = new Chess(`${key} 0 1`);
      const entry = file.positions[key];
      expect(chess.move({ from: entry.best.slice(0, 2), to: entry.best.slice(2, 4), promotion: entry.best.slice(4) || undefined })).toBeTruthy();
    }
  });
});
