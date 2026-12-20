// Chegga Web — plays game music in the browser
//
// Every sound is synthesized with Web Audio: no samples, no library, nothing
// to download, so it works offline. The player hands notes to the audio clock a
// moment early and calls `onMove` when each move is heard.

import { MOVE_SECONDS, type GameMusic, type MusicNote } from "./gameMusic";

const TICK_MS = 25;
const LOOKAHEAD = 0.15; // seconds of sound queued ahead
const LOOKAHEAD_HIDDEN = 1.5; // a hidden tab's timers run about once a second
const START_DELAY = 0.06;

interface Wave {
  type: OscillatorType;
  ratio?: number; // of the note's frequency
  detune?: number; // cents
  level: number;
  decay?: number; // seconds; the partial dies away on its own
}

interface Instrument {
  waves: Wave[];
  attack: number;
  release: number;
  struck?: boolean; // fades from the moment it is hit, instead of holding
  lowpass?: number; // times the note's frequency
  vibrato?: number; // cents
  gain: number;
}

const INSTRUMENTS: Record<Exclude<MusicNote["voice"], "drum">, Instrument> = {
  pluck: { waves: [{ type: "triangle", level: 1 }, { type: "sawtooth", level: 0.25, decay: 0.06 }], attack: 0.004, release: 0.12, struck: true, lowpass: 6, gain: 0.5 },
  bell: { waves: [{ type: "sine", level: 1 }, { type: "sine", ratio: 2.76, level: 0.45, decay: 0.15 }, { type: "sine", ratio: 5.4, level: 0.2, decay: 0.05 }], attack: 0.003, release: 0.3, struck: true, gain: 0.5 },
  flute: { waves: [{ type: "sine", level: 1 }, { type: "sine", ratio: 2, level: 0.22 }, { type: "triangle", ratio: 3, level: 0.05 }], attack: 0.05, release: 0.07, vibrato: 12, gain: 0.4 },
  organ: { waves: [{ type: "sine", level: 1 }, { type: "sine", ratio: 2, level: 0.6 }, { type: "sine", ratio: 3, level: 0.35 }, { type: "sine", ratio: 4, level: 0.25 }], attack: 0.015, release: 0.05, gain: 0.3 },
  strings: { waves: [{ type: "sawtooth", detune: -8, level: 0.5 }, { type: "sawtooth", detune: 8, level: 0.5 }], attack: 0.07, release: 0.18, lowpass: 4, vibrato: 6, gain: 0.65 },
  pad: { waves: [{ type: "triangle", detune: -6, level: 0.7 }, { type: "triangle", detune: 6, level: 0.7 }, { type: "sine", ratio: 2, level: 0.35 }], attack: 0.12, release: 0.3, lowpass: 5, gain: 0.45 },
  chime: { waves: [{ type: "triangle", level: 1 }, { type: "sine", ratio: 4, level: 0.3, decay: 0.08 }], attack: 0.002, release: 0.16, struck: true, gain: 0.6 },
};

/** Queues one note into `out`. Also used with an OfflineAudioContext. */
export function playNote(ctx: BaseAudioContext, out: AudioNode, note: MusicNote, when: number, duration: number): void {
  const panner = ctx.createStereoPanner();
  panner.pan.value = note.pan;
  panner.connect(out);
  const envelope = ctx.createGain();
  envelope.connect(panner);

  if (note.voice === "drum") {
    const drum = ctx.createOscillator();
    drum.frequency.setValueAtTime(190, when);
    drum.frequency.exponentialRampToValueAtTime(55, when + 0.12);
    envelope.gain.setValueAtTime(note.velocity * 0.8, when);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + 0.22);
    drum.connect(envelope);
    drum.start(when);
    drum.stop(when + 0.24);
    return;
  }

  const inst = INSTRUMENTS[note.voice];
  const freq = 440 * 2 ** ((note.midi - 69) / 12);
  const peak = note.velocity * inst.gain;
  const holdUntil = inst.struck ? when + inst.attack : Math.max(when + inst.attack, when + duration);
  const end = holdUntil + inst.release * 6;
  envelope.gain.setValueAtTime(0, when);
  envelope.gain.linearRampToValueAtTime(peak, when + inst.attack);
  envelope.gain.setTargetAtTime(0, holdUntil, inst.release);

  let into: AudioNode = envelope;
  if (inst.lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = Math.min(9000, freq * inst.lowpass);
    filter.connect(envelope);
    into = filter;
  }
  let vibrato: GainNode | null = null;
  if (inst.vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5;
    vibrato = ctx.createGain();
    vibrato.gain.value = inst.vibrato;
    lfo.connect(vibrato);
    lfo.start(when);
    lfo.stop(end);
  }
  for (const wave of inst.waves) {
    const osc = ctx.createOscillator();
    osc.type = wave.type;
    osc.frequency.value = freq * (wave.ratio ?? 1);
    osc.detune.value = wave.detune ?? 0;
    vibrato?.connect(osc.detune);
    const level = ctx.createGain();
    level.gain.setValueAtTime(wave.level, when);
    if (wave.decay) level.gain.setTargetAtTime(0, when, wave.decay);
    osc.connect(level).connect(into);
    osc.start(when);
    osc.stop(end);
  }
}

/** Evens out loud moments, so a chord on top of a drum never distorts. */
export function createOutput(ctx: BaseAudioContext): GainNode {
  const volume = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  volume.connect(limiter).connect(ctx.destination);
  return volume;
}

export type PlayerState = "stopped" | "playing" | "paused";

interface PlayerEvents {
  onMove: (move: number) => void;
  onState: (state: PlayerState) => void;
}

export class MusicPlayer {
  state: PlayerState = "stopped";
  private output: GainNode;
  private run: GainNode | null = null; // everything since the last start, so it can be silenced at once
  private timer = 0;
  private next = 0; // the next note to queue
  private heard = -1; // the last move announced
  private anchorTime = 0; // audio clock time at which...
  private anchorPos = 0; // ...the music was at this many seconds
  private speed = 1;
  private volume = 1;

  private ctx: AudioContext;
  private music: GameMusic;
  private events: PlayerEvents;

  constructor(ctx: AudioContext, music: GameMusic, events: PlayerEvents) {
    this.ctx = ctx;
    this.music = music;
    this.events = events;
    this.output = createOutput(ctx);
  }

  private position(): number {
    return this.anchorPos + Math.max(0, this.ctx.currentTime - this.anchorTime) * this.speed;
  }

  /** Plays from `move` (its own notes first). */
  playFrom(move: number): void {
    this.silence();
    void this.ctx.resume();
    this.run = this.ctx.createGain();
    this.run.connect(this.output);
    const from = Math.max(0, move);
    this.anchorPos = from * MOVE_SECONDS;
    this.anchorTime = this.ctx.currentTime + START_DELAY;
    this.next = this.music.notes.findIndex((n) => n.move >= from);
    if (this.next < 0) this.next = this.music.notes.length;
    this.heard = from - 1;
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    this.setState("playing");
    this.tick();
  }

  pause(): void {
    if (this.state !== "playing") return;
    this.silence();
    this.setState("paused");
  }

  stop(): void {
    this.silence();
    this.setState("stopped");
  }

  setSpeed(speed: number): void {
    this.anchorPos = this.position();
    this.anchorTime = Math.max(this.ctx.currentTime, this.anchorTime);
    this.speed = speed;
  }

  /** 0 to 1. */
  setVolume(volume: number): void {
    this.volume = volume;
    this.output.gain.setTargetAtTime(this.volume ** 2, this.ctx.currentTime, 0.015); // ears are not linear
  }

  dispose(): void {
    this.silence();
    window.setTimeout(() => this.output.disconnect(), 200); // after the fade
  }

  private tick(): void {
    const ahead = document.hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD;
    const now = this.position();
    const until = now + ahead * this.speed;
    while (this.next < this.music.notes.length && this.music.notes[this.next].at < until) {
      const note = this.music.notes[this.next++];
      const when = Math.max(this.ctx.currentTime, this.anchorTime + (note.at - this.anchorPos) / this.speed);
      playNote(this.ctx, this.run!, note, when, note.duration / this.speed);
    }
    if (this.ctx.currentTime < this.anchorTime) return;
    const move = Math.min(this.music.moves - 1, Math.floor(now / MOVE_SECONDS + 1e-6));
    if (move > this.heard) {
      this.heard = move;
      this.events.onMove(move);
    }
    if (this.state === "playing" && now >= this.music.duration) {
      window.clearInterval(this.timer);
      this.setState("stopped"); // no cut: the last notes fade by themselves
    }
  }

  private silence(): void {
    window.clearInterval(this.timer);
    const run = this.run;
    this.run = null;
    if (!run) return;
    run.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015); // a short fade, not a click
    window.setTimeout(() => run.disconnect(), 150);
  }

  private setState(state: PlayerState): void {
    this.state = state;
    this.events.onState(state);
  }
}
