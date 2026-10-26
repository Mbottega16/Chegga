// Chegga Web — precomputed engine answers for common opening positions
//
// The first-run tutorial scan asks the engine about each position it reads.
// Most games begin with well-known lines, and the engine answers the same way
// for the same position every time, so public/opening-evals.json holds those
// answers, written once by scripts/generate-opening-table.mjs. The scan reads
// the table first and asks the engine only for positions it does not have.
//
// A table made at a different search depth than the scan's is ignored, so the
// scan never mixes two strengths of evaluation.

import type { AnalysisLine } from "./engine";

export interface OpeningEval {
  cp?: number; // mover-relative centipawns, as the engine reports them
  mate?: number; // mover-relative moves-to-mate, when the engine found one
  best: string; // the engine's best move, UCI
}

export interface OpeningTable {
  engine: string;
  depth: number;
  fromPly: number;
  toPly: number;
  positions: Record<string, OpeningEval>;
}

export const OPENING_TABLE_URL = "/opening-evals.json";

/** The first four FEN fields: one key per position, however it was reached. */
export function positionKey(fen: string): string {
  return fen.split(" ").slice(0, 4).join(" ");
}

/** The engine's answer for this position, shaped like a live analysis line,
 * or null when the table has no entry for it at this depth. */
export function lookupOpeningLine(table: OpeningTable | null | undefined, fen: string, depth: number): AnalysisLine[] | null {
  if (!table || table.depth !== depth) return null;
  const hit = table.positions[positionKey(fen)];
  if (!hit) return null;
  return [{ multipv: 1, depth, scoreCp: hit.cp, scoreMate: hit.mate, pv: [hit.best] }];
}

/** Fetches the table. A missing or broken file just means the scan asks the
 * engine for everything, as it did before the table existed. */
export async function loadOpeningTable(fetchFn: typeof fetch = fetch): Promise<OpeningTable | null> {
  try {
    const res = await fetchFn(OPENING_TABLE_URL);
    if (!res.ok) return null;
    return (await res.json()) as OpeningTable;
  } catch {
    return null;
  }
}
