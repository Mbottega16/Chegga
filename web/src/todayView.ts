// Chegga Web — render for the "Today" daily session card.
// Pure: returns HTML. The Start buttons carry data-attributes; main.ts
// handles what they do (scroll to + configure the relevant card).

import { iconCheck } from "./icons";
import { FOCUS_MOTIFS, focusMotif, type FocusDay, type FocusPick, type FocusRecord } from "./focusPlan";
import type { FocusProgress } from "./focusProgress";
import type { TodayState, TodayStreak } from "./today";
import { isTodayComplete } from "./today";

export interface TodayFocusView {
  active: FocusRecord | null;
  day: FocusDay | null;
  pick: FocusPick;
  progress: FocusProgress | null;
  hasAnalyzedGames: boolean;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function renderFocusBlock(focus?: TodayFocusView): string {
  if (!focus) return "";
  if (focus.active && focus.day) {
    const m = focusMotif(focus.active);
    const dayText = focus.day.over ? "14 days complete" : `Day ${focus.day.day} of ${focus.day.of}`;
    const options = FOCUS_MOTIFS.map(
      (opt) => `<option value="${esc(opt.id)}"${opt.id === m.id ? " selected" : ""}>${esc(opt.label)}</option>`,
    ).join("");
    const progressLine = focus.progress ? `<p class="today-focus-progress">${esc(focus.progress.text)}</p>` : "";
    const trendsBtn = focus.hasAnalyzedGames
      ? `<button type="button" class="btn-quiet today-focus-btn" data-open-trends>See trends</button>`
      : "";
    return `
      <div class="today-focus" data-focus-active="${esc(m.id)}">
        <p class="today-focus-head"><strong>Fortnight focus: ${esc(m.label)}</strong> · <span class="today-focus-day">${dayText}</span></p>
        ${progressLine}
        <div class="today-focus-actions">
          <label class="sr-only" for="today-focus-select">Change fortnight focus</label>
          <select id="today-focus-select" class="today-focus-select" data-focus-select>${options}</select>
          <button type="button" class="btn-quiet today-focus-btn" data-focus-drop>Drop focus</button>
          ${trendsBtn}
        </div>
      </div>`;
  }
  if (focus.pick.motifId) {
    const trendsBtn = focus.hasAnalyzedGames
      ? `<button type="button" class="btn-quiet today-focus-btn" data-open-trends>See trends</button>`
      : "";
    return `
      <div class="today-focus">
        <p class="today-focus-head"><strong>Suggested 14-day focus: ${esc(focus.pick.label)}</strong></p>
        <p class="status-line">Picked from ${esc(focus.pick.why)}.</p>
        <div class="today-focus-actions">
          <button type="button" class="today-focus-btn" data-focus-start="${esc(focus.pick.motifId)}">Start 14-day focus</button>
          ${trendsBtn}
        </div>
      </div>`;
  }
  if (focus.pick.label) {
    return `
      <div class="today-focus">
        <p class="status-line">Today's puzzles aim at <strong>${esc(focus.pick.label)}</strong> (${esc(focus.pick.why)}).</p>
      </div>`;
  }
  return "";
}

export function renderToday(state: TodayState, streak: TodayStreak, focus?: TodayFocusView): string {
  const complete = isTodayComplete(state);
  const total = Math.max(1, state.items.length);
  const doneCount = state.items.filter((i) => i.done >= i.target).length;
  const pct = Math.round((doneCount / total) * 100);
  const radius = 18;
  const circum = 2 * Math.PI * radius;
  const dashOffset = circum - (pct / 100) * circum;

  const ringSvg = `
    <div class="today-ring-wrap" aria-hidden="true">
      <svg class="today-ring-svg" viewBox="0 0 44 44" width="44" height="44" aria-hidden="true" focusable="false">
        <circle cx="22" cy="22" r="${radius}" fill="none" style="stroke:var(--border-strong)" stroke-width="4" />
        <circle cx="22" cy="22" r="${radius}" fill="none" style="stroke:var(${complete ? "--win" : "--accent"})" stroke-width="4"
          stroke-linecap="round" stroke-dasharray="${circum.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"
          transform="rotate(-90 22 22)" />
        <text x="22" y="25.5" text-anchor="middle" style="fill:var(--text)" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="800">${doneCount}/${state.items.length}</text>
      </svg>
    </div>`;

  // One Start stands out: the first thing still to do.
  const nextItem = state.items.find((i) => i.done < i.target);
  const rows = state.items
    .map((item) => {
      const itemDone = item.done >= item.target;
      const dots = Array.from({ length: item.target }, (_, i) => `<span class="today-dot${i < item.done ? " today-dot-on" : ""}"></span>`).join("");
      const action = itemDone
        ? `<span class="today-check" role="img" aria-label="Done">${iconCheck}</span>`
        : `<button type="button" class="today-start-btn${item === nextItem ? " action-primary" : ""}" data-today-kind="${item.kind}">Start</button>`;
      return `
        <li class="today-item${itemDone ? " today-item-done" : ""}">
          <div class="today-item-main">
            <span class="today-item-label">${esc(item.label)}</span>
            <span class="today-dots">${dots}</span>
          </div>
          ${action}
        </li>`;
    })
    .join("");

  const header = complete
    ? `<div class="today-summary-bar">${ringSvg}<div class="today-summary-copy"><p class="today-complete">Today's set complete &nbsp;<span class="status-line">${streak.current}-day streak (best ${streak.best})</span></p><p class="status-line"><button type="button" id="today-keep-going" class="today-start-btn">Keep training →</button></p></div></div>`
    : `<div class="today-summary-bar">${ringSvg}<div class="today-summary-copy"><p class="status-line">${doneCount}/${state.items.length} done · ${streak.current}-day streak</p></div></div>`;

  return `
    ${header}
    ${renderFocusBlock(focus)}
    <ul class="today-list">${rows}</ul>
  `;
}
