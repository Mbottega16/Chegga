// Chegga Web — precomputes the engine's opening evaluations (public/opening-evals.json).
//
// The first-run tutorial scan reads a visitor's newest games from ply 9 on and
// asks the engine about every position it reads. Most games open with well-known
// lines, and the engine gives the same answer for the same position every time,
// so those answers are computed once, here, and shipped as a static table.
//
// The table is only as good as the engine build and depth it was made with. Both
// are written into the file, and the app ignores a table whose depth is not the
// scan's depth (SCAN_DEFAULTS.depth in src/tutorialMoment.ts).
//
// Run: node scripts/generate-opening-table.mjs   (from web/; about a minute)

import { Chess } from "chess.js";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE_NAME = "stockfish-18-lite-single";
const OUT = join(ROOT, "public", "opening-evals.json");

// The shipped engine is a CommonJS script, and web/ is an ES module package, so
// Node will only load it under a .cjs name. The copy lives in the gitignored
// node_modules/.cache folder and is removed when the run ends.
const WORK = join(ROOT, "node_modules", ".cache", "opening-table");
const ENGINE = join(WORK, `${ENGINE_NAME}.cjs`);
mkdirSync(WORK, { recursive: true });
process.on("exit", () => rmSync(WORK, { recursive: true, force: true }));
copyFileSync(join(ROOT, "public", "engine", `${ENGINE_NAME}.js`), ENGINE);
copyFileSync(join(ROOT, "public", "engine", `${ENGINE_NAME}.wasm`), join(WORK, `${ENGINE_NAME}.wasm`));

const DEPTH = 12; // must match SCAN_DEFAULTS.depth
const FROM_PLY = 8; // the scan's first read position (SCAN_DEFAULTS.minPly - 1)
const TO_PLY = 20;

// Common openings as SAN, without move numbers. Each runs at least TO_PLY plies.
// Every line is checked against chess.js below, so a typo stops the run.
const LINES = [
  "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Nb3 Qe7",
  "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7",
  "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Qxd4 Qxd4 Nxd4 Bd6 Nc3 Bd7 Re1 Ke7",
  "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Be6 Nd5 Rc8",
  "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5 exd5 cxd5 O-O Bc5 Bg5 O-O",
  "e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7 Nxc7+ Kd8 Nxa8 Nb4",
  "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4 Be2 Nc2 Nc3 Nxa1",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be6 f3 Be7 O-O O-O Be3 Nbd7",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8",
  "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4 d6 Nf3 dxe5 Nc3 Nb6 Bc4 e6 O-O Be7 Bb3 O-O",
  "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6",
  "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 dxc5 Bxc5 O-O Nc6 c3 Qb6 Nbd2 Nge7 Re1 O-O",
  "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 Qc7 Qxg7 Rg8 Qxh7 cxd4 Ne2 Nbc6",
  "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 cxd4 cxd4 Nh6 Bd3 Nf5 O-O Be7 Nc3 O-O",
  "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5",
  "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O Nbd7 Qe2 Bg6 e4 Bxe4",
  "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 dxc4 e4 g5 Bg3 b5 Be2 Bb7 O-O Nbd7",
  "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 dxc5 Bxc5 Qe2 O-O Rd1 Qe7 Nc3 Nc6",
  "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Nd3 f5",
  "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O dxc4 Bxc4 Nc6 a3 Bxc3 bxc3 cxd4",
  "d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb7 Bg2 Be7 O-O O-O Nc3 d5 cxd5 exd5 Ne5 Nfd7",
  "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Rb1 O-O Be2 cxd4 cxd4 Nc6",
  "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3 b6 O-O Bb7 Ne5 Qc7",
  "d4 f5 g3 Nf6 Bg2 e6 Nf3 d5 O-O Bd6 c4 c6 b3 O-O Bb2 Qe7 Nc3 Ne4 Nxe4 fxe4",
  "c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O a3 Be6 Rb1 Qd7",
  "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6 Qxc4 b5 Qc2 Bb7 Nbd2 c5",
  "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c5 dxc5 dxc5 Be3 Nc6 Qd2 Qb6 Nb5 Qxb5",
  "e4 Nf6 e5 Nd5 d4 d6 Nf3 dxe5 dxe5 Nb6 c4 g6 Nc3 Bg7 Be3 O-O Be2 c5 O-O Nc6",
  "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6 Be2 Bb4 O-O Nbd7 a3 Be7",
  "e4 e5 Nf3 d6 d4 Nd7 Nc3 Ngf6 Bc4 Be7 O-O O-O Re1 c6 Bg5 h6 Bh4 g5 Nxg5 hxg5",
];

function plyFens(line) {
  const moves = line.split(" ");
  if (moves.length < TO_PLY) throw new Error(`line too short (${moves.length} plies): ${line}`);
  const chess = new Chess();
  const fens = [];
  for (let ply = 0; ply <= TO_PLY; ply++) {
    if (ply >= FROM_PLY) fens.push(chess.fen());
    if (ply < TO_PLY) {
      try {
        chess.move(moves[ply]);
      } catch {
        throw new Error(`illegal move ${moves[ply]} at ply ${ply} in: ${line}`);
      }
    }
  }
  return fens;
}

const positionKey = (fen) => fen.split(" ").slice(0, 4).join(" ");

function startEngine() {
  const proc = spawn(process.execPath, [ENGINE], { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: proc.stdout });
  let onLine = () => {};
  lines.on("line", (line) => onLine(line));
  const send = (cmd) => proc.stdin.write(`${cmd}\n`);
  const waitFor = (text) =>
    new Promise((resolve) => {
      onLine = (line) => {
        if (line.trim() === text) resolve();
      };
    });

  return {
    async ready() {
      send("uci");
      await waitFor("uciok");
      send("isready");
      await waitFor("readyok");
    },
    // Resolves with the last depth-DEPTH score and its best move, the same
    // fields the app reads from a live analysis.
    search(fen) {
      return new Promise((resolve) => {
        let last = null;
        onLine = (line) => {
          if (line.startsWith("info ") && line.includes(" pv ")) {
            const depth = /\bdepth (\d+)/.exec(line);
            if (depth && Number(depth[1]) === DEPTH) last = line;
          } else if (line.startsWith("bestmove")) {
            if (!last) return resolve(null);
            const cp = /\bscore cp (-?\d+)/.exec(last);
            const mate = /\bscore mate (-?\d+)/.exec(last);
            const pv = /\bpv (\S+)/.exec(last);
            resolve({
              cp: cp ? Number(cp[1]) : undefined,
              mate: mate ? Number(mate[1]) : undefined,
              best: pv ? pv[1] : line.split(" ")[1],
            });
          }
        };
        send(`position fen ${fen}`);
        send(`go depth ${DEPTH}`);
      });
    },
    stop() {
      send("quit");
    },
  };
}

const fensByKey = new Map();
const badLines = [];
for (const line of LINES) {
  try {
    for (const fen of plyFens(line)) fensByKey.set(positionKey(fen), fen);
  } catch (err) {
    badLines.push(err.message);
  }
}
if (badLines.length) throw new Error(`fix these lines first:\n${badLines.join("\n")}`);
console.log(`${LINES.length} lines, ${fensByKey.size} distinct positions at plies ${FROM_PLY}-${TO_PLY}`);

const engine = startEngine();
await engine.ready();
const positions = {};
let done = 0;
for (const [key, fen] of fensByKey) {
  const result = await engine.search(fen);
  if (!result || !result.best) throw new Error(`engine gave no answer for ${fen}`);
  positions[key] = result;
  done += 1;
  if (done % 50 === 0) console.log(`  ${done}/${fensByKey.size}`);
}
engine.stop();

const sorted = Object.fromEntries(Object.entries(positions).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const table = { engine: ENGINE_NAME, depth: DEPTH, fromPly: FROM_PLY, toPly: TO_PLY, positions: sorted };
writeFileSync(OUT, `${JSON.stringify(table, null, 1)}\n`);
console.log(`wrote ${Object.keys(sorted).length} positions to ${OUT}`);
