// Chegga Web — the review's music bar: play, pause, stop, speed, volume, and
// save as MIDI. main.ts loads this file (and the composer, the synth and the
// MIDI writer with it) the first time the music button is tapped.

import "./music.css";
import { composeGame, type MusicMove } from "./gameMusic";
import { buildMidiFile } from "./midiFile";
import { MusicPlayer, type PlayerState } from "./musicPlayer";
import { iconDownload, iconPause, iconPlay, svgIcon } from "./icons";

const iconStop = svgIcon(`<rect x="5" y="5" width="14" height="14" fill="currentColor"></rect>`);
const speaker = `<path d="M11 5 6 9H2v6h4l5 4z"></path>`;
const iconSound = svgIcon(`${speaker}<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"></path>`);
const iconMuted = svgIcon(`${speaker}<path d="m16 9 6 6M22 9l-6 6"></path>`);

export interface MusicPanel {
  /** The viewer went to another move: play on, or wait, from there. */
  movedTo(move: number): void;
  toggle(): void;
  pause(): void;
  close(): void;
}

export interface MusicPanelOptions {
  ctx: AudioContext | null; // made inside the tap, which is when browsers allow sound
  moves: MusicMove[];
  at: number; // the move on the board, -1 before the first
  fileName: string;
  showMove: (move: number) => void;
  onState: (playing: boolean) => void;
}

/** Fills `host` with the controls and starts playing. */
export function openMusicPanel(host: HTMLElement, opts: MusicPanelOptions): MusicPanel {
  const music = composeGame(opts.moves);
  const last = opts.moves.length - 1;
  let at = opts.at;

  host.innerHTML = `
    <div class="music-row">
      <button type="button" class="icon-btn" id="music-play" aria-label="Play music" data-tip="Play music">${iconPlay}</button>
      <button type="button" class="icon-btn" id="music-stop" aria-label="Stop music" data-tip="Stop">${iconStop}</button>
      <span class="music-status" id="music-status"></span>
      <button type="button" class="btn-quiet music-save" id="music-save" aria-label="Save the music as a MIDI file">${iconDownload}<span>MIDI</span></button>
    </div>
    <div class="music-row">
      <label class="music-slider"><span>Speed</span><input type="range" id="music-speed" min="0.5" max="2" step="0.25" value="1"><output id="music-speed-out">1×</output></label>
      <button type="button" class="icon-btn" id="music-mute" aria-label="Mute music" aria-pressed="false" data-tip="Mute">${iconSound}</button>
      <label class="music-slider"><span class="sr-only">Music volume</span><input type="range" id="music-volume" min="0" max="100" step="5" value="80"></label>
    </div>`;
  host.hidden = false;
  const el = <T extends HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const playBtn = el<HTMLButtonElement>("music-play");
  const stopBtn = el<HTMLButtonElement>("music-stop");
  const muteBtn = el<HTMLButtonElement>("music-mute");
  const speed = el<HTMLInputElement>("music-speed");
  const volume = el<HTMLInputElement>("music-volume");
  const status = el("music-status");
  let state: PlayerState = "stopped";
  let muted = false;

  const paint = () => {
    const word = { playing: "Playing", paused: "Paused", stopped: "Stopped" }[state];
    status.textContent = opts.ctx ? `${word}, move ${Math.floor(Math.max(0, at) / 2) + 1} of ${Math.floor(last / 2) + 1}` : "No sound in this browser";
    const label = state === "playing" ? "Pause music" : "Play music";
    playBtn.innerHTML = state === "playing" ? iconPause : iconPlay;
    playBtn.setAttribute("aria-label", label);
    playBtn.dataset.tip = label;
    stopBtn.disabled = state === "stopped";
  };

  const player = opts.ctx
    ? new MusicPlayer(opts.ctx, music, {
        onMove: (move) => {
          // The review was left or covered: stop with it, rather than play on
          // with no controls in sight.
          if (host.offsetParent === null) return player!.pause();
          at = move;
          opts.showMove(move);
          paint();
        },
        onState: (next) => {
          state = next;
          opts.onState(next === "playing");
          paint();
        },
      })
    : null;

  const applyVolume = () => player?.setVolume(muted ? 0 : Number(volume.value) / 100);
  const toggle = () => {
    if (state === "playing") player?.pause();
    else player?.playFrom(at >= last ? 0 : at); // at the end, play it again from the top
  };

  playBtn.addEventListener("click", toggle);
  stopBtn.addEventListener("click", () => {
    player?.stop();
    at = -1;
    opts.showMove(-1);
    paint();
  });
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.innerHTML = muted ? iconMuted : iconSound;
    applyVolume();
  });
  speed.addEventListener("input", () => {
    player?.setSpeed(Number(speed.value));
    el("music-speed-out").textContent = `${speed.value}×`;
  });
  volume.addEventListener("input", applyVolume);
  el("music-save").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([buildMidiFile(music)], { type: "audio/midi" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = opts.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000); // Safari reads it after the click
  });
  if (!player) for (const control of [playBtn, muteBtn, speed, volume]) control.disabled = true;

  // Space presses the focused button here; elsewhere in the review it is play/pause.
  host.onkeydown = (e) => {
    if (e.key === " ") e.stopPropagation();
  };

  applyVolume();
  paint();
  if (player) toggle();

  return {
    movedTo(move) {
      if (move === at) return; // the same move redrawn (the heat map turned on or off)
      at = move;
      if (state === "playing") player!.playFrom(move);
      else paint();
    },
    toggle,
    pause: () => player?.pause(),
    close() {
      player?.stop();
      player?.dispose();
      host.hidden = true;
      host.innerHTML = "";
    },
  };
}
