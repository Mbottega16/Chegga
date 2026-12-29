// Chegga Web — Coach Dossier: a 1-page diagnostic brief for coaches & lessons
//
// Combines the analyses Chegga already computes (tactical motifs, Blunder DNA,
// clock leaks, unconverted winning positions, PK taxonomy prerequisites, and
// the difference-in-differences focus check) into one interpretable, printable
// student report. Also stores coach-flagged heatmap moments in localStorage
// (zero backend needed for v1 validation).

import type { GameRecord, MoveAnalysisRecord } from "./db";
import type { BlunderDnaProfile } from "./blunderDnaProfile";
import type { ClockLeaks } from "./clockLeaks";
import type { ThrownGame } from "./convertTheWin";
import type { FocusRecord } from "./focusPlan";
import { computeDifferenceInDifferences, type FocusDiffInDiff } from "./focusProgress";
import { PK_NODES, type PkNode } from "./pkTaxonomy";
import { computeMotifSummary, type MotifExample, type MotifRow, type MotifSummary } from "./tacticalMotifs";

// --- PK prerequisite mapping for tactical motifs ---

export const MOTIF_TO_PK: Record<string, string> = {
  missed_mate: "TC-30-05",
  allowed_mate: "TC-30-05",
  fork: "TC-10-01",
  pin: "TC-10-02",
  skewer: "TC-10-03",
  back_rank: "TC-20-03",
  trapped_piece: "TC-30-04",
  hung_material: "TC-10-06",
  missed_capture: "BV-20-02",
};

const PK_BY_CODE = new Map<string, PkNode>(PK_NODES.map((n) => [n.code, n]));

export interface PkLink {
  node: PkNode;
  prereqs: PkNode[];
}

export function pkLinkForMotif(motifId: string): PkLink | undefined {
  const code = MOTIF_TO_PK[motifId];
  if (!code) return undefined;
  const node = PK_BY_CODE.get(code);
  if (!node) return undefined;
  const prereqs = node.prereqs.map((p) => PK_BY_CODE.get(p)).filter((x): x is PkNode => !!x);
  return { node, prereqs };
}

// --- Flagged heatmap moments (localStorage, per student handle) ---

export interface FlaggedCandidate {
  san: string;
  uci: string;
  tier: string;
  gapCp: number;
  line: string[];
}

export interface FlaggedMoment {
  id: string; // `${gameId}:${ply}`
  gameId: string;
  ply: number;
  moveNumber: number;
  side: "white" | "black";
  fenBefore: string;
  san: string;
  uci: string;
  classification?: string;
  bestMoveSan?: string;
  bestMoveUci?: string;
  gapCp?: number;
  note: string;
  flaggedAt: number;
  candidates: FlaggedCandidate[];
}

const FLAG_KEY = "chegga-web:coach-flags:";

function safeUser(username: string): string {
  return (username || "local").trim().toLowerCase();
}

export function loadFlaggedMoments(username: string): FlaggedMoment[] {
  try {
    const raw = localStorage.getItem(FLAG_KEY + safeUser(username));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FlaggedMoment[]) : [];
  } catch {
    return [];
  }
}

function saveFlaggedMoments(username: string, moments: FlaggedMoment[]): void {
  try {
    localStorage.setItem(FLAG_KEY + safeUser(username), JSON.stringify(moments));
  } catch {
    // best-effort storage
  }
}

export function flagIdFor(gameId: string, ply: number): string {
  return `${gameId}:${ply}`;
}

export function isFlaggedMoment(username: string, gameId: string, ply: number): boolean {
  const id = flagIdFor(gameId, ply);
  return loadFlaggedMoments(username).some((m) => m.id === id);
}

/** Adds or removes a flagged moment; returns true when it is now saved. */
export function toggleFlaggedMoment(username: string, moment: FlaggedMoment): boolean {
  const list = loadFlaggedMoments(username);
  const idx = list.findIndex((m) => m.id === moment.id);
  if (idx >= 0) {
    list.splice(idx, 1);
    saveFlaggedMoments(username, list);
    return false;
  }
  list.unshift(moment);
  saveFlaggedMoments(username, list.slice(0, 24));
  return true;
}

export function updateFlaggedNote(username: string, id: string, note: string): void {
  const list = loadFlaggedMoments(username);
  const item = list.find((m) => m.id === id);
  if (!item) return;
  item.note = note.trim();
  saveFlaggedMoments(username, list);
}

export function removeFlaggedMoment(username: string, id: string): void {
  const list = loadFlaggedMoments(username).filter((m) => m.id !== id);
  saveFlaggedMoments(username, list);
}

// --- Dossier synthesis ---

export interface DossierLeak {
  motifId: string;
  label: string;
  side: MotifRow["motif"]["side"];
  count: number;
  blunders: number;
  avgLossPawns: number;
  totalLossPawns: number;
  advice: string;
  trainLabel: string;
  pk?: PkLink;
  examples: MotifExample[];
}

export type SampleTrust = "low" | "moderate" | "strong";

export interface DossierSnapshot {
  username: string;
  generatedDate: string;
  gamesSynced: number;
  gamesAnalyzed: number;
  movesAnalyzed: number;
  ratingRange?: { min: number; max: number; latest: number };
  timeClasses: string[];
  trust: SampleTrust;
  trustNote: string;
}

export interface CoachDossier {
  snapshot: DossierSnapshot;
  topLeaks: DossierLeak[];
  dnaTraits: string[];
  clockHeadline?: string;
  timeouts?: ClockLeaks["timeouts"];
  unconvertedCount: number;
  unconvertedWorst?: ThrownGame;
  focusLabel?: string;
  focusStartDate?: string;
  proof?: FocusDiffInDiff;
  lessonAgenda: string[];
  flaggedMoments: FlaggedMoment[];
}

export interface DossierInput {
  username: string;
  allGames: GameRecord[];
  analyzedGames: GameRecord[];
  ownMoves: MoveAnalysisRecord[];
  motifs?: MotifSummary | null;
  dna?: BlunderDnaProfile | null;
  clock?: ClockLeaks | null;
  thrown?: ThrownGame[];
  focus?: FocusRecord | null;
  flaggedMoments?: FlaggedMoment[];
  now?: Date;
}

function ownRating(g: GameRecord): number {
  return g.userColor === "white" ? g.whiteRating : g.blackRating;
}

function sampleTrust(analyzedGames: number): { trust: SampleTrust; note: string } {
  if (analyzedGames < 8) {
    return {
      trust: "low",
      note: `Small sample (${analyzedGames} analyzed games). Treat rankings as early clues until at least 8–15 games are analyzed.`,
    };
  }
  if (analyzedGames < 25) {
    return {
      trust: "moderate",
      note: `Moderate sample (${analyzedGames} analyzed games). Reliable for top habits; check sample counts before changing openings.`,
    };
  }
  return {
    trust: "strong",
    note: `Strong sample (${analyzedGames} analyzed games). Enough data for pattern ranking and before/after comparisons.`,
  };
}

function localDateIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function buildCoachDossier(input: DossierInput): CoachDossier {
  const now = input.now ?? new Date();
  const motifs = input.motifs ?? computeMotifSummary(input.analyzedGames, input.ownMoves);
  const { trust, note } = sampleTrust(input.analyzedGames.length);

  const sortedByTime = [...input.analyzedGames].sort((a, b) => a.endTime - b.endTime);
  const ratings = sortedByTime.map(ownRating).filter((r) => r > 0);
  const ratingRange = ratings.length
    ? { min: Math.min(...ratings), max: Math.max(...ratings), latest: ratings[ratings.length - 1] }
    : undefined;

  const timeClasses = Array.from(new Set(input.allGames.map((g) => g.timeClass).filter(Boolean))).sort();

  // Rank leaks by total estimated pawn cost (count * avgLoss), not raw count,
  // excluding "positional" when enough concrete tactical leaks exist.
  const rows = motifs?.rows ?? [];
  const concreteRows = rows.filter((r) => r.motif.id !== "positional");
  const pool = concreteRows.length >= 3 ? concreteRows : rows;
  const topLeaks: DossierLeak[] = [...pool]
    .map((row) => ({
      motifId: row.motif.id,
      label: row.motif.label,
      side: row.motif.side,
      count: row.count,
      blunders: row.blunders,
      avgLossPawns: Math.round((row.avgLossCp / 100) * 10) / 10,
      totalLossPawns: Math.round(((row.count * row.avgLossCp) / 100) * 10) / 10,
      advice: row.motif.advice,
      trainLabel: row.motif.trainLabel,
      pk: pkLinkForMotif(row.motif.id),
      examples: row.examples.slice(0, 2),
    }))
    .sort((a, b) => b.totalLossPawns - a.totalLossPawns || b.count - a.count)
    .slice(0, 3);

  const dnaTraits = input.dna?.traits ?? [];
  const clockHeadline = input.clock?.advice?.[0];
  const thrown = input.thrown ?? [];
  const unconvertedWorst = thrown[0];

  const proof = input.focus
    ? computeDifferenceInDifferences(input.focus, input.analyzedGames, input.ownMoves)
    : undefined;

  const lessonAgenda: string[] = [];
  const leadLeak = topLeaks[0];
  if (leadLeak) {
    const prereq = leadLeak.pk?.prereqs[0];
    if (prereq) {
      lessonAgenda.push(
        `Start with prerequisite ${prereq.code} (${prereq.name}) before drilling ${leadLeak.label.toLowerCase()}.`,
      );
    } else {
      lessonAgenda.push(`Review the ${leadLeak.examples.length || "top"} worst "${leadLeak.label}" examples with the heat map in Squares mode first.`);
    }
    if (leadLeak.trainLabel) {
      lessonAgenda.push(`Assign 10–15 minutes of ${leadLeak.trainLabel.toLowerCase()} as the next 14-day focus.`);
    }
  }
  if (clockHeadline) {
    lessonAgenda.push(`Clock check: ${clockHeadline}`);
  } else if (thrown.length >= 2) {
    lessonAgenda.push(`Conversion check: replay ${thrown.length} unconverted winning game${thrown.length === 1 ? "" : "s"} against the bot from the slip move.`);
  }
  if (proof && proof.verdict === "outpaced") {
    lessonAgenda.push(`Keep reinforcing the current focus briefly, then rotate to the #2 leak once the sample passes 20 games.`);
  } else if (proof && proof.verdict === "lagged") {
    lessonAgenda.push(`Current focus has not separated from baseline yet — tighten the drill difficulty or revisit the prerequisite concept.`);
  } else if (!lessonAgenda.length) {
    lessonAgenda.push("Analyze at least 8 recent games to generate a targeted lesson plan.");
  }

  return {
    snapshot: {
      username: input.username,
      generatedDate: localDateIso(now),
      gamesSynced: input.allGames.length,
      gamesAnalyzed: input.analyzedGames.length,
      movesAnalyzed: input.ownMoves.length,
      ratingRange,
      timeClasses,
      trust,
      trustNote: note,
    },
    topLeaks,
    dnaTraits,
    clockHeadline,
    timeouts: input.clock?.timeouts,
    unconvertedCount: thrown.length,
    unconvertedWorst,
    focusLabel: input.focus ? (topLeaks.find((l) => l.motifId === input.focus!.motifId)?.label ?? input.focus.motifId) : undefined,
    focusStartDate: input.focus?.startDate,
    proof,
    lessonAgenda: lessonAgenda.slice(0, 4),
    flaggedMoments: input.flaggedMoments ?? [],
  };
}
