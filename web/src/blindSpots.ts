// Chegga Web — blind spots: which chances does this player not notice?
//
// An engine says what the best move was. This asks a different question, about
// the person: when an opponent slips, does this player notice, and which kind
// of move do they overlook? It counts every chance, taken or not, so the
// result is a rate and not a list of mistakes.
//
// The lesson built from it mixes missed chances with positions from the same
// games where nothing special was there. A puzzle always tells you there is
// something to find. A real game does not, so the lesson counts both kinds of
// error: a chance not seen, and a chance "seen" that was not there.
//
// Plain counting over stored analysis. No engine calls.

import type { GameRecord, MoveAnalysisRecord } from "./db";

export type MoveKind = "check" | "capture" | "retreat" | "quiet";

export const KIND_INFO: Record<MoveKind, { label: string; plural: string; ask: string }> = {
  check: { label: "A check", plural: "checks", ask: "Look at every check first, even one that seems to lose a piece." },
  capture: { label: "A capture", plural: "captures", ask: "Name every capture on the board before you choose a move." },
  retreat: { label: "A move back", plural: "moves back", ask: "Could one of your pieces do more by going back?" },
  quiet: { label: "A quiet move", plural: "quiet moves", ask: "What did the last move stop protecting? Which piece can use that?" },
};
const KINDS = Object.keys(KIND_INFO) as MoveKind[];

/** The opponent's move gave away at least this much. Chegga's own convention. */
const SLIP_CP = 100;
/** Already this far ahead, a missed chance changes nothing, so it is not counted. */
const ALREADY_WON_CP = 500;
/** Still this far behind after the slip, there was no real chance. */
const STILL_LOST_CP = -300;
/** A kind needs this many chances before the report calls it a blind spot. */
export const MIN_KIND_CHANCES = 6;
/** Fewer chances than this and the report gives no rates at all. */
export const MIN_CHANCES = 10;
export const LESSON_SIDE = 4; // positions of each sort in one lesson

export interface LessonPosition {
  id: string; // `${gameId}:${ply}`
  gameId: string;
  ply: number;
  fen: string;
  side: "white" | "black";
  /** The opponent's move that led here, when it is stored. */
  last?: { san: string; uci: string };
  played: string;
  best: string;
  kind: MoveKind;
  lossCp: number;
  chance: boolean;
}

export interface KindRow {
  kind: MoveKind;
  chances: number;
  seen: number;
}

export interface BlindSpots {
  chances: number;
  seen: number;
  kinds: KindRow[];
  /** The kind this player overlooks clearly more often than the others. */
  weakest?: KindRow;
  missed: LessonPosition[];
  calm: LessonPosition[];
}

const clamp = (cp: number | undefined) => Math.max(-1000, Math.min(1000, cp ?? 0));

export function moveKind(san: string, uci: string, side: "white" | "black"): MoveKind {
  if (/[+#]/.test(san)) return "check";
  if (san.includes("x")) return "capture";
  const forward = (Number(uci[3]) - Number(uci[1])) * (side === "white" ? 1 : -1);
  return /^[NBRQK]/.test(san) && forward < 0 ? "retreat" : "quiet";
}

export function computeBlindSpots(games: GameRecord[], moves: MoveAnalysisRecord[]): BlindSpots {
  const colorOf = new Map(games.map((g) => [g.chessComUuid, g.userColor]));
  const at = new Map(moves.map((m) => [`${m.gameId}:${m.ply}`, m]));
  const rows = new Map<MoveKind, KindRow>(KINDS.map((kind) => [kind, { kind, chances: 0, seen: 0 }]));
  const missed: LessonPosition[] = [];
  const calm: LessonPosition[] = [];

  for (const m of moves) {
    if (colorOf.get(m.gameId) !== m.sideToMove || !m.bestMoveSan || !m.bestMoveUci) continue;
    const previous = at.get(`${m.gameId}:${m.ply - 2}`);
    if (!previous) continue;
    const sign = m.sideToMove === "white" ? 1 : -1;
    const was = clamp(previous.evalAfterCp) * sign; // before the opponent moved
    const now = clamp(m.evalBeforeCp) * sign; // after the opponent moved
    const kind = moveKind(m.bestMoveSan, m.bestMoveUci, m.sideToMove);
    const reply = at.get(`${m.gameId}:${m.ply - 1}`);
    const position = (chance: boolean): LessonPosition => ({
      id: `${m.gameId}:${m.ply}`,
      gameId: m.gameId,
      ply: m.ply,
      fen: m.fenBefore,
      side: m.sideToMove,
      last: reply && { san: reply.san, uci: reply.uci },
      played: m.san,
      best: m.bestMoveSan!,
      kind,
      lossCp: m.centipawnLoss,
      chance,
    });

    if (now - was >= SLIP_CP && was < ALREADY_WON_CP && now > STILL_LOST_CP) {
      const row = rows.get(kind)!;
      row.chances += 1;
      if (m.centipawnLoss < SLIP_CP) row.seen += 1;
      else missed.push(position(true));
    } else if (
      // Nothing there: a level game, no slip, and a second move as good as the best.
      m.ply > 16 &&
      Math.abs(now) < 150 &&
      Math.abs(now - was) <= 20 &&
      m.uci !== m.bestMoveUci &&
      m.centipawnLoss <= 15 &&
      (kind === "quiet" || kind === "retreat")
    ) {
      calm.push(position(false));
    }
  }

  const kinds = [...rows.values()].filter((r) => r.chances > 0);
  const chances = kinds.reduce((n, r) => n + r.chances, 0);
  const seen = kinds.reduce((n, r) => n + r.seen, 0);
  const missRate = (r: { chances: number; seen: number }) => 1 - r.seen / r.chances;
  const weakest =
    chances >= MIN_CHANCES
      ? kinds
          .filter((r) => {
            const others = { chances: chances - r.chances, seen: seen - r.seen };
            return r.chances >= MIN_KIND_CHANCES && others.chances > 0 && missRate(r) - missRate(others) >= 0.15;
          })
          .sort((a, b) => missRate(b) - missRate(a))[0]
      : undefined;
  return { chances, seen, kinds, weakest, missed, calm };
}

/** Small repeatable shuffle, so a printed sheet and its answers always agree. */
function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + i;
    const j = (h >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Up to four missed chances and as many calm positions, in mixed order.
 * Positions from earlier lessons come last. Empty when there is too little. */
export function buildLesson(spots: BlindSpots, usedIds: string[], seed: string): LessonPosition[] {
  const used = new Set(usedIds);
  const fresh = (p: LessonPosition) => (used.has(p.id) ? 1 : 0);
  const weak = (p: LessonPosition) => (p.kind === spots.weakest?.kind ? 0 : 1);
  const missed = [...spots.missed].sort((a, b) => fresh(a) - fresh(b) || weak(a) - weak(b) || b.lossCp - a.lossCp);
  const calm = shuffled(spots.calm, seed).sort((a, b) => fresh(a) - fresh(b));
  const n = Math.min(LESSON_SIDE, missed.length, calm.length);
  return n < 2 ? [] : shuffled([...missed.slice(0, n), ...calm.slice(0, n)], seed);
}

// --- Lesson results (localStorage, per player) ---

export interface LessonResult {
  date: string; // local YYYY-MM-DD
  chances: number;
  seen: number;
  calm: number;
  falseAlarms: number;
  ids: string[];
}

const KEY = "chegga-web:lessons:";
const keyFor = (username: string) => KEY + username.trim().toLowerCase();

export function scoreLesson(items: LessonPosition[], answers: boolean[], date: string): LessonResult {
  const count = (chance: boolean, said: boolean) => items.filter((p, i) => p.chance === chance && answers[i] === said).length;
  return {
    date,
    chances: items.filter((p) => p.chance).length,
    seen: count(true, true),
    calm: items.filter((p) => !p.chance).length,
    falseAlarms: count(false, true),
    ids: items.map((p) => p.id),
  };
}

/** Oldest first. */
export function loadLessons(username: string): LessonResult[] {
  try {
    const list = JSON.parse(localStorage.getItem(keyFor(username)) ?? "[]");
    return Array.isArray(list) ? list.filter((r) => typeof r?.date === "string" && Array.isArray(r.ids)) : [];
  } catch {
    return [];
  }
}

export function saveLesson(username: string, result: LessonResult): void {
  try {
    localStorage.setItem(keyFor(username), JSON.stringify([...loadLessons(username), result].slice(-20)));
  } catch {
    // blocked storage: the result shows now and is not kept
  }
}
