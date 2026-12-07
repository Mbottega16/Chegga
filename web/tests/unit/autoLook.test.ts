// Which pieces and board a visitor sees (owner, 2026-12-07): their own
// choice in Customize, else the connected account's look, else Chegga's.
import { describe, it, expect, beforeEach } from "vitest";
import { getPieceSet, getPieceChoice, setPieceSet, pieceImgUrl } from "../../src/pieceSet";
import { applyBoardTheme, getBoardChoice, loadSavedBoardTheme } from "../../src/boardTheme";

const store = new Map<string, string>();
const painted: Record<string, string> = {};
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  },
  document: { documentElement: { style: { setProperty: (k: string, v: string) => void (painted[k] = v) } } },
  window: { dispatchEvent: () => true },
});

const look = () => {
  loadSavedBoardTheme();
  return { pieces: getPieceSet(), light: painted["--board-square-light"], dark: painted["--board-square-dark"] };
};

describe("the automatic look", () => {
  beforeEach(() => store.clear());

  it("Chegga only: Chegga's own pieces on the Harbor board", () => {
    expect(look()).toEqual({ pieces: "chegga", light: "#d7e3ea", dark: "#3f6a83" });
    expect(pieceImgUrl("w", "n")).toMatch(/piece\/chegga\/wN\.svg$/);
  });

  it("a connected Chess.com account: mpchess on the green board", () => {
    store.set("chegga-web:last-site", "chesscom");
    expect(look()).toEqual({ pieces: "mpchess", light: "#e6e9c6", dark: "#6e9150" });
  });

  it("a connected Lichess account: Lichess's defaults, Cburnett on brown", () => {
    store.set("chegga-web:last-site", "lichess");
    expect(look()).toEqual({ pieces: "cburnett", light: "#f0d9b5", dark: "#b58863" });
  });

  it("a choice made in Customize wins over the account, and Automatic hands it back", () => {
    store.set("chegga-web:last-site", "lichess");
    setPieceSet("merida");
    applyBoardTheme("slate");
    expect(look()).toEqual({ pieces: "merida", light: "#252c3a", dark: "#18181a" });
    setPieceSet("auto");
    applyBoardTheme("auto");
    expect(getPieceChoice()).toBe("auto");
    expect(getBoardChoice()).toBe("auto");
    expect(look()).toEqual({ pieces: "cburnett", light: "#f0d9b5", dark: "#b58863" });
  });

  it("choosing Harbor on purpose sticks, though Harbor saved by the old automatic write does not", () => {
    store.set("chegga-web:last-site", "chesscom");
    store.set("chegga-web:board-theme", "harbor"); // written on every visit before 2026-12-07
    expect(getBoardChoice()).toBe("auto");
    applyBoardTheme("harbor");
    expect(getBoardChoice()).toBe("harbor");
    store.set("chegga-web:board-theme", "tan"); // an old saved theme other than the default was a choice
    store.delete("chegga-web:board-theme-chosen");
    expect(getBoardChoice()).toBe("tan");
  });

  it("the old hidden Modern value counts as no choice", () => {
    store.set("chegga-web:piece-set", "modern");
    expect(getPieceChoice()).toBe("auto");
    expect(getPieceSet()).toBe("chegga");
  });
});
