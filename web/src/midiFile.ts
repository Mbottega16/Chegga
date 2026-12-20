// Chegga Web — game music as a standard MIDI file (format 0, General MIDI)
//
// Small enough to write by hand: a header, then one track of timed events. One
// move is one beat at 120 beats a minute, so the bars line up in any music
// program. MIDI pans a whole channel rather than a note, so each instrument
// gets one channel per side of the stereo field.

import { MOVE_SECONDS, type GameMusic, type MusicNote, type Voice } from "./gameMusic";

const TICKS_PER_BEAT = 480;
const DRUM_CHANNEL = 9; // fixed by General MIDI

/** General MIDI programs, counted from 0. */
const PROGRAMS: Record<Exclude<Voice, "drum">, number> = {
  pluck: 45, // pizzicato strings
  bell: 14, // tubular bells
  flute: 73,
  organ: 19, // church organ
  strings: 48, // string ensemble
  pad: 89, // warm pad
  chime: 9, // glockenspiel
};

/** A number in MIDI's variable-length form: seven bits a byte, high byte first. */
function variableLength(value: number): number[] {
  const bytes = [value & 0x7f];
  for (let rest = value >> 7; rest > 0; rest >>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return bytes;
}

const chunk = (name: string, body: number[]) => [
  ...[...name].map((c) => c.charCodeAt(0)),
  ...[24, 16, 8, 0].map((shift) => (body.length >> shift) & 0xff),
  ...body,
];

export function buildMidiFile(music: GameMusic): Uint8Array<ArrayBuffer> {
  const ticks = (seconds: number) => Math.round((seconds / MOVE_SECONDS) * TICKS_PER_BEAT);
  const events: { tick: number; order: number; bytes: number[] }[] = [];
  const channels = new Map<string, number>();

  const channelFor = (note: MusicNote): number => {
    if (note.voice === "drum") return DRUM_CHANNEL;
    const key = `${note.voice}/${note.pan}`;
    const known = channels.get(key);
    if (known !== undefined) return known;
    const channel = channels.size < DRUM_CHANNEL ? channels.size : channels.size + 1;
    channels.set(key, channel);
    events.push({ tick: 0, order: 0, bytes: [0xc0 | channel, PROGRAMS[note.voice]] });
    events.push({ tick: 0, order: 0, bytes: [0xb0 | channel, 10, Math.round(64 + note.pan * 63)] });
    return channel;
  };

  const placed = music.notes.map((n) => ({
    start: ticks(n.at),
    end: ticks(n.at + n.duration),
    channel: channelFor(n),
    midi: n.midi,
    velocity: Math.max(1, Math.round(n.velocity * 127)),
  }));
  // A key cannot be pressed twice: a note still held when the same one comes
  // again on its channel ends there, or its release would cut the new one off.
  const held = new Map<string, (typeof placed)[number]>();
  for (const n of placed) {
    const key = `${n.channel}/${n.midi}`;
    const before = held.get(key);
    if (before && before.end > n.start) before.end = n.start;
    held.set(key, n);
  }
  for (const n of placed) {
    events.push({ tick: n.start, order: 2, bytes: [0x90 | n.channel, n.midi, n.velocity] });
    events.push({ tick: n.end, order: 1, bytes: [0x80 | n.channel, n.midi, 0] }); // releases before presses
  }
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);

  const track: number[] = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]; // 500,000 microseconds a beat
  let now = 0;
  for (const e of events) {
    track.push(...variableLength(e.tick - now), ...e.bytes);
    now = e.tick;
  }
  track.push(0, 0xff, 0x2f, 0); // end of track

  return new Uint8Array([
    ...chunk("MThd", [0, 0, 0, 1, TICKS_PER_BEAT >> 8, TICKS_PER_BEAT & 0xff]),
    ...chunk("MTrk", track),
  ]);
}
