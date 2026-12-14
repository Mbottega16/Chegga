import { describe, expect, it, vi } from "vitest";
import { CALM_MESSAGE, ERROR_LOG_MAX, UserError, errorText, readErrorLog, recordError } from "../../src/errorLog";
import { LichessHttpError } from "../../src/lichessClient";
import { SiteSyncError } from "../../src/siteSync";
import { ChessComHttpError } from "../../src/chessComClient";

const fakeStore = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};
const visitorText = (err: unknown) => errorText(err, undefined, false);
vi.spyOn(console, "warn").mockImplementation(() => {});

describe("error log", () => {
  it("keeps only the last 20, each with a time", () => {
    const store = fakeStore();
    for (let i = 0; i < ERROR_LOG_MAX + 5; i++) recordError("error", `boom ${i}`, store);
    const log = readErrorLog(store);
    expect(log).toHaveLength(ERROR_LOG_MAX);
    expect(log[0].detail).toBe("boom 5");
    expect(log.at(-1)!.detail).toBe("boom 24");
    expect(Number.isNaN(Date.parse(log[0].at))).toBe(false);
  });

  it("survives blocked or damaged storage", () => {
    expect(() => recordError("error", "x", { getItem: () => "{", setItem: () => { throw new Error("full"); } })).not.toThrow();
  });
});

describe("what a visitor reads", () => {
  it("never shows a crash's own words, file names or addresses", () => {
    for (const err of [
      new TypeError("Cannot read properties of undefined (reading 'pgn')"),
      new Error("Chess engine worker failed to load or crashed: x (/engine/stockfish-18-lite-single.js:1)"),
      new Error('Timed out waiting for response to "uci"'),
      "a thrown string from somewhere",
      null,
    ]) {
      expect(visitorText(err)).toBe(CALM_MESSAGE);
    }
    expect(visitorText(new ChessComHttpError(503, "https://api.chess.com/pub/player/x"))).toBe("Chess.com could not be reached (error 503)");
    expect(visitorText(new TypeError("Failed to fetch"))).toBe("The connection failed. Check it and try again");
  });

  it("keeps the messages written for visitors", () => {
    for (const err of [new UserError("Paste a PGN first."), new SiteSyncError("No such account."), new LichessHttpError(429, "Slow down.")]) {
      expect(visitorText(err)).toBe(err.message);
    }
  });

  it("shows the detail when details are on", () => {
    expect(errorText(new TypeError("boom"), undefined, true)).toBe("boom");
  });
});
