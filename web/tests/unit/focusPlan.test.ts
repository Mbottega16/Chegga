// The training program's picking and its named fortnight (focusPlan.ts), and
// how Today uses them (today.ts).
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  FOCUS_DAYS,
  dropFocus,
  focusDay,
  getFocus,
  pickFocus,
  startFocus,
  themesForAssessment,
  themesForToday,
  type FocusPick,
} from "../../src/focusPlan";
import { buildToday, rethemeToday } from "../../src/today";
import { renderToday } from "../../src/todayView";
import { computeMotifSummary, motifFor } from "../../src/tacticalMotifs";
import { computeBlunderDnaProfile } from "../../src/blunderDnaProfile";
import type { MoveAnalysisRecord } from "../../src/db";
import { game, move } from "./_factories";

const g = game({ chessComUuid: "g1", userColor: "white" });
const mistake = (ply: number, tag: string | undefined, over: Partial<MoveAnalysisRecord> = {}) =>
  move({ gameId: "g1", ply, sideToMove: "white", classification: "mistake", centipawnLoss: 200, blunderTag: tag, ...over });
const good = (ply: number, over: Partial<MoveAnalysisRecord> = {}) =>
  move({ gameId: "g1", ply, sideToMove: "white", classification: "good", centipawnLoss: 10, ...over });

const noPhase = { phaseThemes: [] as string[] };

describe("pickFocus", () => {
  it("takes the top motif's own puzzle themes (hung pieces -> hanging piece puzzles)", () => {
    const motifs = computeMotifSummary([g], [mistake(1, "hung_material"), mistake(3, "hung_material"), mistake(5, "fork")]);
    const pick = pickFocus({ motifs, dna: null, phaseThemes: ["endgame"] });
    expect(pick.source).toBe("motif");
    expect(pick.motifId).toBe("hung_material");
    expect(pick.themes).toEqual(motifFor("hung_material").themes);
    expect(pick.label).toBe("Left a piece hanging");
    expect(pick.why).toContain("2 of your 3");
  });

  it("falls back to the Blunder DNA standout when the only mistakes are slow slips", () => {
    // 10 of 40 endgame moves are mistakes, 2 of 40 middlegame ones: endgame stands out.
    const own = [
      ...Array.from({ length: 40 }, (_, i) => (i < 10 ? mistake(1 + i * 2, "positional", { gamePhase: "endgame" }) : good(1 + i * 2, { gamePhase: "endgame" }))),
      ...Array.from({ length: 40 }, (_, i) => (i < 2 ? mistake(101 + i * 2, "positional", { gamePhase: "middlegame" }) : good(101 + i * 2, { gamePhase: "middlegame" }))),
    ];
    const motifs = computeMotifSummary([g], own);
    expect(motifs?.top).toBeUndefined();
    const dna = computeBlunderDnaProfile([g], own);
    const pick = pickFocus({ motifs, dna, phaseThemes: ["opening"] });
    expect(pick.source).toBe("dna");
    expect(pick.label).toBe("Endgame");
    expect(pick.themes).toContain("endgame");
    expect(pick.motifId).toBeUndefined();
  });

  it("falls back to the weakest phase, then to nothing", () => {
    const phase = pickFocus({ motifs: null, dna: null, phaseThemes: ["opening"], phaseLabel: "Opening accuracy" });
    expect(phase).toMatchObject({ source: "phase", themes: ["opening"], label: "Opening accuracy" });
    expect(pickFocus({ motifs: null, dna: null, ...noPhase })).toEqual({ source: "default", label: "", why: "", themes: [] });
  });
});

describe("themesForAssessment (Today's old weakest-phase themes)", () => {
  it("keeps the old mapping", () => {
    expect(themesForAssessment(null)).toEqual([]);
    expect(themesForAssessment({ weakest: { category: "endgame" } })).toEqual(["endgame", "rookEndgame", "pawnEndgame"]);
    expect(themesForAssessment({ weakest: { category: "opening" } })).toEqual(["opening"]);
    expect(themesForAssessment({ weakest: { category: "middlegame" } })).toEqual(["fork", "pin", "discoveredAttack"]);
    expect(
      themesForAssessment({ weakest: { category: "middlegame" }, prescription: { action: { kind: "puzzle", blunderTag: "hung_material" } } }),
    ).toEqual(["hangingPiece"]);
  });
});

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("the named fortnight", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });

  it("starts on a day and counts Day 1 of 14 through Day 14 of 14, then is over", () => {
    const rec = startFocus("u", "fork", "2026-12-01")!;
    expect(rec).toEqual({ motifId: "fork", startDate: "2026-12-01" });
    expect(focusDay(rec, "2026-12-01")).toEqual({ day: 1, of: FOCUS_DAYS, over: false });
    expect(focusDay(rec, "2026-12-03")).toEqual({ day: 3, of: FOCUS_DAYS, over: false });
    expect(focusDay(rec, "2026-12-14")).toEqual({ day: 14, of: FOCUS_DAYS, over: false });
    expect(focusDay(rec, "2026-12-15")).toEqual({ day: 14, of: FOCUS_DAYS, over: true });
    expect(focusDay(rec, "2027-01-20").over).toBe(true);
  });

  it("counts across a month and year end", () => {
    const rec = startFocus("u", "pin", "2026-12-28")!;
    expect(focusDay(rec, "2027-01-02")).toEqual({ day: 6, of: FOCUS_DAYS, over: false });
  });

  it("survives a reload (read back from storage), one focus per visitor", () => {
    startFocus("u", "fork", "2026-12-01");
    expect(getFocus("u")).toEqual({ motifId: "fork", startDate: "2026-12-01" });
    expect(getFocus("someone-else")).toBeNull();
  });

  it("changing the focus replaces it and restarts the count", () => {
    startFocus("u", "fork", "2026-12-01");
    startFocus("u", "pin", "2026-12-05");
    expect(getFocus("u")).toEqual({ motifId: "pin", startDate: "2026-12-05" });
  });

  it("can be dropped", () => {
    startFocus("u", "fork", "2026-12-01");
    dropFocus("u");
    expect(getFocus("u")).toBeNull();
  });

  it("refuses an id puzzles cannot train, and ignores a damaged record", () => {
    expect(startFocus("u", "positional")).toBeUndefined();
    expect(startFocus("u", "nonsense")).toBeUndefined();
    expect(getFocus("u")).toBeNull();
    localStorage.setItem("chegga-web:focus:u", "{not json");
    expect(getFocus("u")).toBeNull();
    localStorage.setItem("chegga-web:focus:u", JSON.stringify({ motifId: "positional", startDate: "2026-12-01" }));
    expect(getFocus("u")).toBeNull();
  });

  it("ignores a record with a damaged start date instead of showing Day NaN", () => {
    for (const startDate of ["garbage", "", "2026-13-45", "12/01/2026", "2026-12-01T00:00"]) {
      localStorage.setItem("chegga-web:focus:u", JSON.stringify({ motifId: "fork", startDate }));
      expect(getFocus("u"), startDate).toBeNull();
    }
    localStorage.setItem("chegga-web:focus:u", JSON.stringify({ motifId: "fork", startDate: "2026-12-01" }));
    expect(getFocus("u")).toEqual({ motifId: "fork", startDate: "2026-12-01" });
  });
});

describe("Today follows the focus", () => {
  const pick: FocusPick = { source: "motif", label: "Left a piece hanging", why: "", themes: ["hangingPiece"], motifId: "hung_material" };

  it("a running fortnight wins over the pick; once it is over the pick is back", () => {
    const rec = { motifId: "fork", startDate: "2026-12-01" };
    expect(themesForToday(rec, pick, "2026-12-05")).toEqual({ themes: ["fork"], name: "Fortnight focus: Allowed a fork" });
    expect(themesForToday(rec, pick, "2026-12-20")).toEqual({ themes: ["hangingPiece"], name: "Your top mistake: Left a piece hanging" });
    expect(themesForToday(null, pick)).toEqual({ themes: ["hangingPiece"], name: "Your top mistake: Left a piece hanging" });
  });

  const input = { ratingMin: 1100, ratingMax: 1300, hasAnalyzedGames: true, dueReviewCount: 1, unredeemedCount: 1 };

  it("the themed puzzles carry the focus name and its themes", () => {
    const state = buildToday({ ...input, focusThemes: ["fork"], focusName: "Fortnight focus: Allowed a fork" });
    const themed = state.items.find((i) => i.kind === "themed")!;
    expect(themed.label).toContain("Fortnight focus: Allowed a fork");
    expect(themed.themes).toEqual(["fork"]);
  });

  it("without a focus name the label lists the themes as before", () => {
    const themed = buildToday({ ...input, focusThemes: ["fork", "pin"] }).items.find((i) => i.kind === "themed")!;
    expect(themed.label).toContain("Themes:");
    const mixed = buildToday({ ...input, focusThemes: [] }).items.find((i) => i.kind === "themed")!;
    expect(mixed.label).toContain("Mixed tactics");
  });

  it("re-aiming mid-day changes the themes and keeps the progress", () => {
    const before = buildToday({ ...input, focusThemes: ["fork"], focusName: "Fortnight focus: Allowed a fork" });
    before.items[0].done = 2;
    before.items[1].done = 1;
    const fresh = buildToday({ ...input, focusThemes: ["pin"], focusName: "Fortnight focus: Allowed a pin" });
    const after = rethemeToday(before, fresh);
    expect(after.items[0].themes).toEqual(["pin"]);
    expect(after.items[0].label).toContain("Allowed a pin");
    expect(after.items.map((i) => i.done)).toEqual(before.items.map((i) => i.done));
    expect(after.items.map((i) => i.kind)).toEqual(before.items.map((i) => i.kind));
  });
});

describe("renderToday with fortnight focus", () => {
  const state = buildToday({
    focusThemes: ["fork"],
    focusName: "Fortnight focus: Allowed a fork",
    ratingMin: 1100,
    ratingMax: 1300,
    hasAnalyzedGames: true,
    dueReviewCount: 1,
    unredeemedCount: 0,
  });
  const streak = { current: 2, best: 4, lastCompletedDate: "2026-12-08" };
  const pick: FocusPick = {
    source: "motif",
    label: "Allowed a fork",
    why: "your most common kind of mistake: 4 of your 10",
    themes: ["fork"],
    motifId: "fork",
  };

  it("shows Day 3 of 14, progress with counts, select, and drop button when active", () => {
    const html = renderToday(state, streak, {
      active: { motifId: "fork", startDate: "2026-12-01" },
      day: { day: 3, of: 14, over: false },
      pick,
      progress: {
        motifId: "fork",
        since: { games: 3, moves: 90, mistakes: 2 },
        before: { games: 10, moves: 300, mistakes: 12 },
        verdict: "not_enough",
        text: "Not enough games yet: 3 of 8 analyzed since you started.",
      },
      hasAnalyzedGames: true,
    });
    expect(html).toContain("Fortnight focus: Allowed a fork");
    expect(html).toContain("Day 3 of 14");
    expect(html).toContain("Not enough games yet: 3 of 8 analyzed since you started.");
    expect(html).toContain("data-focus-select");
    expect(html).toContain("data-focus-drop");
    expect(html).toContain("data-open-trends");
  });

  it("shows 14 days complete once the fortnight finishes", () => {
    const html = renderToday(state, streak, {
      active: { motifId: "fork", startDate: "2026-11-20" },
      day: { day: 14, of: 14, over: true },
      pick,
      progress: null,
      hasAnalyzedGames: true,
    });
    expect(html).toContain("14 days complete");
  });

  it("shows a suggested focus with a Start 14-day focus button when none is active", () => {
    const html = renderToday(state, streak, {
      active: null,
      day: null,
      pick,
      progress: null,
      hasAnalyzedGames: true,
    });
    expect(html).toContain("Suggested 14-day focus: Allowed a fork");
    expect(html).toContain('data-focus-start="fork"');
    expect(html).toContain("Start 14-day focus");
  });

  it("shows a plain reason line for DNA or phase fallback without a motif start button", () => {
    const html = renderToday(state, streak, {
      active: null,
      day: null,
      pick: { source: "dna", label: "Endgame", why: "your mistakes run 2.4 times your usual rate here", themes: ["endgame"] },
      progress: null,
      hasAnalyzedGames: true,
    });
    expect(html).toContain("Endgame");
    expect(html).toContain("2.4 times your usual rate");
    expect(html).not.toContain("data-focus-start");
  });
});
