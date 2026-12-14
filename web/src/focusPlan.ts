// Chegga Web — the training program: one weakest area, named for a fortnight
//
// Today's themed puzzles used to aim at the weakest of four game phases. The
// Lab's findings (Tactical motifs, Blunder DNA) say something sharper about
// what you actually lose to, so the daily set follows them instead:
//
//   1. the motif behind most of your mistakes (a hung piece, an allowed fork),
//   2. else the strongest standout in Blunder DNA that puzzles can train,
//   3. else the weakest game phase, as before.
//
// You can also name that area as a 14-day focus ("Day 3 of 14"), kept in this
// browser only. One focus at a time; drop or change it any day. Whether it
// moved is focusProgress.ts's job. Pure apart from the localStorage helpers.

import { MOTIFS, motifFor, type MotifInfo, type MotifSummary } from "./tacticalMotifs";
import type { BlunderDnaProfile, DnaBucket } from "./blunderDnaProfile";
import { todayLocalDate } from "./today";

export const FOCUS_DAYS = 14;

export type FocusSource = "motif" | "dna" | "phase" | "default";

export interface FocusPick {
  source: FocusSource;
  /** What Today calls it: "Left a piece hanging", "Endgame". Empty for "default". */
  label: string;
  /** One plain sentence on why this was picked. */
  why: string;
  /** Lichess puzzle themes that train it; empty for "default" (Today then mixes tactics). */
  themes: string[];
  /** Set when the area is a tactic motif: the only kind a fortnight can name and count. */
  motifId?: string;
}

/** The motifs a fortnight can be about: the ones puzzles can train. */
export const FOCUS_MOTIFS: MotifInfo[] = MOTIFS.filter((m) => m.themes.length > 0);

const PHASE_THEMES: Record<string, string[]> = {
  opening: ["opening"],
  middlegame: ["fork", "pin", "discoveredAttack"],
  endgame: ["endgame", "rookEndgame", "pawnEndgame"],
};
// Panic and rush are both "the clock is the problem": quick, common tactics.
const CLOCK_THEMES = ["fork", "hangingPiece"];

/** The phase or clock bucket that runs furthest above normal in Blunder DNA.
 * The score and piece strands name no puzzle theme, so they are skipped. */
function trainableStandout(dna: BlunderDnaProfile | null): { bucket: DnaBucket; themes: string[] } | undefined {
  if (!dna) return undefined;
  let best: { bucket: DnaBucket; themes: string[] } | undefined;
  for (const strand of dna.strands) {
    const b = strand.standout;
    if (!b) continue;
    const themes = strand.id === "phase" ? PHASE_THEMES[b.id] : strand.id === "clock" && b.id !== "steady" ? CLOCK_THEMES : undefined;
    if (!themes) continue;
    if (!best || b.lift > best.bucket.lift) best = { bucket: b, themes };
  }
  return best;
}

export interface PickInput {
  motifs: MotifSummary | null;
  dna: BlunderDnaProfile | null;
  /** The weakest-phase themes Today used before; [] when there is no assessment. */
  phaseThemes: string[];
  phaseLabel?: string;
}

export function pickFocus(input: PickInput): FocusPick {
  const top = input.motifs?.top;
  if (top && top.motif.themes.length > 0) {
    return {
      source: "motif",
      label: top.motif.label,
      why: `your most common kind of mistake: ${top.count} of your ${input.motifs!.total}`,
      themes: top.motif.themes,
      motifId: top.motif.id,
    };
  }
  const standout = trainableStandout(input.dna);
  if (standout) {
    return {
      source: "dna",
      label: standout.bucket.label,
      why: `your mistakes run ${standout.bucket.lift.toFixed(1)} times your usual rate here`,
      themes: standout.themes,
    };
  }
  if (input.phaseThemes.length) {
    return { source: "phase", label: input.phaseLabel ?? "Your weakest phase", why: "your weakest game phase", themes: input.phaseThemes };
  }
  return { source: "default", label: "", why: "", themes: [] };
}

/** The weakest-phase themes Today used before the program. [] with no assessment. */
export function themesForAssessment(
  a: { weakest?: { category: string }; prescription?: { action: { kind: string; blunderTag?: string } } } | null,
): string[] {
  if (!a || !a.weakest) return [];
  const cat = a.weakest.category;
  const action = a.prescription?.action;
  if (action && action.kind === "puzzle" && action.blunderTag) {
    const map: Record<string, string[]> = {
      hung_material: ["hangingPiece"],
      missed_capture: ["capturingDefender", "hangingPiece"],
      missed_mate: ["mate", "mateIn2"],
      allowed_mate: ["defensiveMove"],
      positional: ["quietMove"],
    };
    if (map[action.blunderTag]) return map[action.blunderTag];
  }
  if (cat === "endgame") return ["endgame", "rookEndgame", "pawnEndgame"];
  if (cat === "opening") return ["opening"];
  if (cat === "timeManagement") return ["fork", "hangingPiece"];
  return ["fork", "pin", "discoveredAttack"]; // middlegame default
}

// --- the named fortnight ------------------------------------------------

export interface FocusRecord {
  motifId: string;
  /** Local date the fortnight began, YYYY-MM-DD. */
  startDate: string;
}

const KEY = "chegga-web:focus:";

export function getFocus(user: string): FocusRecord | null {
  try {
    const raw = localStorage.getItem(KEY + user);
    if (!raw) return null;
    const rec = JSON.parse(raw) as Partial<FocusRecord>;
    if (typeof rec.motifId !== "string" || typeof rec.startDate !== "string") return null;
    // A damaged date would make the day count NaN ("Day NaN of 14").
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.startDate) || Number.isNaN(new Date(rec.startDate + "T00:00:00").getTime())) return null;
    return FOCUS_MOTIFS.some((m) => m.id === rec.motifId) ? { motifId: rec.motifId, startDate: rec.startDate } : null;
  } catch {
    return null;
  }
}

/** Starts (or restarts) a focus today. Undefined, and nothing saved, for an
 * id puzzles cannot train. */
export function startFocus(user: string, motifId: string, today = todayLocalDate()): FocusRecord | undefined {
  if (!FOCUS_MOTIFS.some((m) => m.id === motifId)) return undefined;
  const rec: FocusRecord = { motifId, startDate: today };
  try {
    localStorage.setItem(KEY + user, JSON.stringify(rec));
  } catch {
    // best-effort only, like the rest of the progress data
  }
  return rec;
}

export function dropFocus(user: string): void {
  try {
    localStorage.removeItem(KEY + user);
  } catch {
    // best-effort only
  }
}

export interface FocusDay {
  /** 1 on the day it starts. Stops at FOCUS_DAYS. */
  day: number;
  of: number;
  /** True once the fortnight is past its last day. */
  over: boolean;
}

function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86_400_000);
}

export function focusDay(rec: FocusRecord, today = todayLocalDate()): FocusDay {
  const day = Math.max(1, daysBetween(rec.startDate, today) + 1);
  return { day: Math.min(day, FOCUS_DAYS), of: FOCUS_DAYS, over: day > FOCUS_DAYS };
}

export function focusMotif(rec: FocusRecord): MotifInfo {
  return motifFor(rec.motifId);
}

/** The themes Today aims at: a fortnight still running wins over the pick. */
export function themesForToday(rec: FocusRecord | null, pick: FocusPick, today = todayLocalDate()): { themes: string[]; name: string } {
  if (rec && !focusDay(rec, today).over) {
    const m = focusMotif(rec);
    return { themes: m.themes, name: `Fortnight focus: ${m.label}` };
  }
  return { themes: pick.themes, name: pick.label ? `Your top mistake: ${pick.label}` : "" };
}
