// Chegga Web — a chess game as music, mapping "Orchestra"
//
// One pure function: a list of moves in, a list of timed notes out. No sound,
// no DOM, no chance, so the same game is always the same piece of music. The
// browser player (musicPlayer.ts) and the MIDI file (midiFile.ts) both read
// the notes made here.
//
// The mapping:
//   - every move takes one beat, and its piece picks the instrument
//   - the square it lands on picks the pitch: file = the note, rank = the octave
//   - only the five notes of C major pentatonic are used, and no two of those
//     clash, so notes can ring into each other
//   - a capture is louder with a drum, a check adds a quick rising figure,
//     checkmate ends on a long chord
//   - castling sounds king and rook together, a promotion runs up the scale
//   - White plays on the left, Black on the right

/** One half-move. A review step fits as it is. */
export interface MusicMove {
  side: "white" | "black";
  san: string; // "Nf3", "exd5", "O-O", "e8=Q+", "Qxf7#"
  to: string; // the square the piece lands on
}

export type Voice = "pluck" | "bell" | "flute" | "organ" | "strings" | "pad" | "chime" | "drum";

export interface MusicNote {
  at: number; // seconds from the start, at normal speed
  duration: number; // seconds
  midi: number; // MIDI note number, 60 = middle C
  velocity: number; // loudness, 0-1
  voice: Voice;
  pan: number; // -1 left, 1 right
  move: number; // index of the move that made it
}

export interface GameMusic {
  notes: MusicNote[]; // in time order
  moves: number;
  duration: number; // until the last note has ended
}

/** Seconds per move at normal speed. */
export const MOVE_SECONDS = 0.5;

const PIECES: Record<string, { voice: Voice; duration: number; shift: number }> = {
  P: { voice: "pluck", duration: 0.35, shift: 0 },
  N: { voice: "bell", duration: 0.7, shift: 0 },
  B: { voice: "flute", duration: 0.75, shift: 0 },
  R: { voice: "organ", duration: 0.8, shift: -12 }, // rooks and kings sit an octave lower
  Q: { voice: "strings", duration: 1, shift: 0 },
  K: { voice: "pad", duration: 1.2, shift: -12 },
};

const PENTATONIC = [0, 2, 4, 7, 9]; // C D E G A
const LOWEST = 48; // C3
export const DRUM_NOTE = 36; // the bass drum's number in General MIDI
const FINAL_CHORD = [36, 48, 55, 60, 64, 67, 72]; // C major, low to high

/** The scale's note `degree` steps up from C3. */
function scaleNote(degree: number): number {
  return LOWEST + 12 * Math.floor(degree / 5) + PENTATONIC[degree % 5];
}

/** The scale step a square stands for: a to h climb the scale, and the ranks
 * fall into three octaves (1-3, 4-5, 6-8). */
function squareDegree(square: string): number {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  return file + 5 * (rank <= 3 ? 0 : rank <= 5 ? 1 : 2);
}

export function composeGame(moves: MusicMove[]): GameMusic {
  const notes: MusicNote[] = [];
  moves.forEach((m, move) => {
    const at = move * MOVE_SECONDS;
    const pan = m.side === "white" ? -0.5 : 0.5;
    const castles = m.san.startsWith("O-O");
    const capture = m.san.includes("x");
    const mate = m.san.includes("#");
    const promoted = /=([QRBN])/.exec(m.san)?.[1];
    const letter = castles ? "K" : /^[KQRBN]/.test(m.san) ? m.san[0] : "P";
    const velocity = capture ? 0.95 : 0.65;
    const play = (piece: string, degree: number, offset = 0, duration?: number) => {
      const p = PIECES[piece];
      notes.push({ at: at + offset, duration: duration ?? p.duration, midi: scaleNote(degree) + p.shift, velocity, voice: p.voice, pan, move });
    };
    const degree = squareDegree(m.to);

    play(letter, degree);
    if (castles) play("R", squareDegree(`${m.san.startsWith("O-O-O") ? "d" : "f"}${m.to[1]}`));
    if (promoted) for (let i = 1; i <= 4; i++) play(promoted, degree + i, i * 0.08, i === 4 ? 0.8 : 0.15);
    if (capture) notes.push({ at, duration: 0.2, midi: DRUM_NOTE, velocity: 0.9, voice: "drum", pan: 0, move });
    if (mate) {
      const end = at + MOVE_SECONDS;
      notes.push({ at: end, duration: 0.2, midi: DRUM_NOTE, velocity: 1, voice: "drum", pan: 0, move });
      for (const midi of FINAL_CHORD) notes.push({ at: end, duration: 4, midi, velocity: 0.6, voice: "strings", pan: 0, move });
    } else if (m.san.includes("+")) {
      // G, A, C: a question left hanging, high above the moves.
      [79, 81, 84].forEach((midi, i) =>
        notes.push({ at: at + 0.2 + i * 0.08, duration: i === 2 ? 0.5 : 0.12, midi, velocity: 0.7, voice: "chime", pan, move }),
      );
    }
  });
  notes.sort((a, b) => a.at - b.at); // stable: notes that start together keep their order
  return { notes, moves: moves.length, duration: Math.max(0, ...notes.map((n) => n.at + n.duration)) };
}
