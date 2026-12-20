// A game as music: the mapping from moves to notes, and the MIDI file made of it.
import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import { composeGame, DRUM_NOTE, MOVE_SECONDS, type MusicMove } from "../../src/gameMusic";
import { buildMidiFile } from "../../src/midiFile";

function movesOf(pgn: string, fen?: string): MusicMove[] {
  const chess = new Chess();
  chess.loadPgn(fen ? `[SetUp "1"]\n[FEN "${fen}"]\n\n${pgn}` : pgn);
  return chess.history({ verbose: true }).map((m) => ({ side: m.color === "w" ? "white" : "black", san: m.san, to: m.to }));
}

const SCHOLARS_MATE = movesOf("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#");

describe("composeGame", () => {
  it("turns a known short game into a known list of notes", () => {
    const { notes, moves, duration } = composeGame(SCHOLARS_MATE);
    expect(moves).toBe(7);
    expect(notes.map((n) => [n.at, n.move, n.voice, n.midi, n.pan])).toEqual([
      [0, 0, "pluck", 69, -0.5], // e4
      [0.5, 1, "pluck", 69, 0.5], // e5
      [1, 2, "strings", 76, -0.5], // Qh5
      [1.5, 3, "bell", 76, 0.5], // Nc6
      [2, 4, "flute", 64, -0.5], // Bc4
      [2.5, 5, "bell", 84, 0.5], // Nf6
      [3, 6, "strings", 84, -0.5], // Qxf7#
      [3, 6, "drum", DRUM_NOTE, 0], // the capture
      [3.5, 6, "drum", DRUM_NOTE, 0], // checkmate
      ...[36, 48, 55, 60, 64, 67, 72].map((midi) => [3.5, 6, "strings", midi, 0]),
    ]);
    expect(duration).toBe(7.5);
  });

  it("gives the same notes for the same game every time", () => {
    expect(composeGame(SCHOLARS_MATE)).toEqual(composeGame(SCHOLARS_MATE));
  });

  it("plays every move, in time, and only from the scale", () => {
    const moves = movesOf("1. d4 d5 2. c4 dxc4 3. e3 b5 4. a4 c6 5. axb5 cxb5 6. Qf3 Nc6 7. Qxc6+ Bd7 8. Qf3 Rc8");
    const { notes } = composeGame(moves);
    moves.forEach((_, i) => expect(notes.some((n) => n.move === i && n.at === i * MOVE_SECONDS && n.voice !== "drum")).toBe(true));
    for (const n of notes) if (n.voice !== "drum") expect([0, 2, 4, 7, 9]).toContain(n.midi % 12);
    expect([...notes].sort((a, b) => a.at - b.at)).toEqual(notes);
  });

  it("makes a capture louder, with a drum", () => {
    const { notes } = composeGame(movesOf("1. e4 d5 2. exd5"));
    const capture = notes.filter((n) => n.move === 2);
    expect(capture.map((n) => n.voice)).toEqual(["pluck", "drum"]);
    expect(capture[0].velocity).toBeGreaterThan(notes[0].velocity);
    expect(notes.filter((n) => n.move < 2 && n.voice === "drum")).toEqual([]);
  });

  it("adds a rising figure to a check, inside its own beat", () => {
    const check = composeGame(movesOf("1. e4 f6 2. Qh5+")).notes.filter((n) => n.voice === "chime");
    expect(check.map((n) => n.midi)).toEqual([79, 81, 84]);
    expect(check[0].at).toBeGreaterThan(2 * MOVE_SECONDS);
    expect(check[2].at).toBeLessThan(3 * MOVE_SECONDS);
  });

  it("sounds king and rook together when castling", () => {
    const castle = (pgn: string) => {
      const { notes, moves } = composeGame(movesOf(pgn));
      return notes.filter((n) => n.move === moves - 1).map((n) => [n.voice, n.midi, n.at - (moves - 1) * MOVE_SECONDS]);
    };
    expect(castle("1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O")).toEqual([["pad", 50, 0], ["organ", 48, 0]]); // g1, f1
    expect(castle("1. d4 d5 2. Nc3 Nc6 3. Bf4 Bf5 4. Qd2 Qd7 5. O-O-O")).toEqual([["pad", 40, 0], ["organ", 43, 0]]); // c1, d1
  });

  it("runs up the scale in the new piece's sound when a pawn promotes", () => {
    const { notes } = composeGame(movesOf("1. a8=Q", "8/P6k/8/8/8/8/8/K7 w - - 0 1"));
    expect(notes.map((n) => [n.voice, n.midi])).toEqual([["pluck", 72], ["strings", 74], ["strings", 76], ["strings", 79], ["strings", 81]]);
  });

  it("has nothing to play for a game with no moves", () => {
    expect(composeGame([])).toEqual({ notes: [], moves: 0, duration: 0 });
  });
});

/** A small reader, written apart from the writer, so a mistake in one shows. */
function readMidi(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer);
  const text = (at: number) => String.fromCharCode(...bytes.slice(at, at + 4));
  expect(text(0)).toBe("MThd");
  expect([view.getUint32(4), view.getUint16(8), view.getUint16(10), view.getUint16(12)]).toEqual([6, 0, 1, 480]);
  expect(text(14)).toBe("MTrk");
  expect(view.getUint32(18)).toBe(bytes.length - 22);
  const on: { tick: number; channel: number; midi: number }[] = [];
  const programs = new Map<number, number>();
  const down = new Set<string>();
  let at = 22;
  let tick = 0;
  let ended = false;
  while (at < bytes.length) {
    let delta = 0;
    let b: number;
    do {
      b = bytes[at++];
      delta = delta * 128 + (b & 127);
    } while (b & 128);
    tick += delta;
    const status = bytes[at++];
    const channel = status & 15;
    if (status === 0xff) {
      ended = bytes[at] === 0x2f;
      at += 2 + bytes[at + 1];
    } else if (status >> 4 === 0xc) programs.set(channel, bytes[at++]);
    else {
      const [a, c] = [bytes[at++], bytes[at++]];
      const key = `${channel}/${a}`;
      if (status >> 4 === 9) {
        expect(down.has(key), `note ${key} pressed twice at ${tick}`).toBe(false);
        expect(c).toBeGreaterThan(0);
        down.add(key);
        on.push({ tick, channel, midi: a });
      } else if (status >> 4 === 8) expect(down.delete(key)).toBe(true);
    }
  }
  expect(ended).toBe(true);
  expect(down.size).toBe(0); // nothing left ringing
  return { on, programs };
}

describe("buildMidiFile", () => {
  it("holds exactly the composed notes, one beat a move", () => {
    const music = composeGame(SCHOLARS_MATE);
    const { on } = readMidi(buildMidiFile(music));
    const key = (x: number[]) => x.join("/");
    expect(on.map((n) => key([n.tick, n.midi])).sort()).toEqual(music.notes.map((n) => key([Math.round(n.at * 960), n.midi])).sort());
  });

  it("gives each instrument and side its own channel, with drums on 10", () => {
    const { on, programs } = readMidi(buildMidiFile(composeGame(SCHOLARS_MATE)));
    expect(on.filter((n) => n.midi === DRUM_NOTE && n.tick === 2880).map((n) => n.channel)).toEqual([9]);
    expect(programs.has(9)).toBe(false);
    expect([...programs.values()].sort((a, b) => a - b)).toEqual([14, 45, 45, 48, 48, 73]);
  });

  it("fits every instrument a game can use into 16 channels", () => {
    // Both sides play all six pieces and give check, and the game ends in mate.
    const sans = ["e4", "Nf3+", "Bc4+", "Re1+", "Qd2+", "Ke2"].flatMap((san) => [
      { side: "white" as const, san, to: "e4" },
      { side: "black" as const, san, to: "e5" },
    ]);
    const { programs } = readMidi(buildMidiFile(composeGame([...sans, { side: "white", san: "Qxf7#", to: "f7" }])));
    expect(programs.size).toBe(15);
    expect(Math.max(...programs.keys())).toBe(15);
  });

  it("restarts a note that is still ringing", () => {
    // Two knight moves by one side to the same note, closer together than it rings.
    const fast = { notes: [0, 0.25].map((at) => ({ at, duration: 1, midi: 60, velocity: 1, voice: "bell" as const, pan: 0, move: 0 })), moves: 1, duration: 1.25 };
    expect(readMidi(buildMidiFile(fast)).on).toHaveLength(2);
  });
});
