// Chegga Web — the "Chances noticed" part of the dossier, the lesson, and its
// printed worksheet. HTML only; main.ts handles the clicks.

import { KIND_INFO, MIN_CHANCES, type BlindSpots, type LessonPosition, type LessonResult } from "./blindSpots";
import { renderMiniBoardSvg } from "./miniBoardSvg";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
const percent = (seen: number, of: number) => `${Math.round((100 * seen) / of)}%`;

function board(p: LessonPosition): string {
  return renderMiniBoardSvg(p.fen, p.side, p.last && [p.last.uci.slice(0, 2), p.last.uci.slice(2, 4)]);
}
const toMove = (p: LessonPosition) => (p.side === "white" ? "White to move" : "Black to move");

export function lessonLine(r: LessonResult): string {
  const alarms = r.falseAlarms === 1 ? "1 false alarm" : `${r.falseAlarms} false alarms`;
  return `${r.seen} of ${r.chances} chances seen, ${alarms}`;
}

export function answerText(p: LessonPosition): string {
  if (!p.chance) return `Nothing special. More than one move was fine, such as ${p.best} or ${p.played}.`;
  const cost = p.lossCp >= 1000 ? "threw away a winning chance" : `gave up ${(p.lossCp / 100).toFixed(1)} pawns`;
  return `There was a chance: ${p.best}. In the game, ${p.played} ${cost}.`;
}

export function renderBlindSpots(spots: BlindSpots | undefined, lessons: LessonResult[], canTeach: boolean): string {
  if (!spots) {
    return `
      <section class="dossier-block dossier-no-print">
        <h3>Chances noticed</h3>
        <p class="dossier-muted">The sample games have invented scores, so this part needs a real account.</p>
      </section>`;
  }
  if (spots.chances < MIN_CHANCES) {
    return `
      <section class="dossier-block dossier-no-print">
        <h3>Chances noticed</h3>
        <p class="dossier-muted">Opponents have slipped ${spots.chances} ${spots.chances === 1 ? "time" : "times"} so far. This part needs at least ${MIN_CHANCES}, usually four or five analyzed games.</p>
      </section>`;
  }
  const weak = spots.weakest;
  const rows = spots.kinds
    .map((r) => `<tr><td>${KIND_INFO[r.kind].label}</td><td class="mono">${r.chances}</td><td class="mono">${r.seen}</td><td class="mono">${percent(r.seen, r.chances)}</td></tr>`)
    .join("");
  const recent = lessons.slice(-3).reverse();
  return `
    <section class="dossier-block">
      <h3>Chances noticed</h3>
      <p>Opponents slipped ${spots.chances} times. This player used ${spots.seen} of those chances (${percent(spots.seen, spots.chances)}).</p>
      ${
        weak
          ? `<p><strong>${weak.chances < 20 ? "Possible blind spot" : "Blind spot"}: ${KIND_INFO[weak.kind].plural}.</strong> ${weak.chances - weak.seen} of ${weak.chances} were missed. Ask: "${KIND_INFO[weak.kind].ask}"</p>`
          : `<p class="dossier-muted">No kind of move is missed clearly more often than the others.</p>`
      }
      <table class="dossier-proof-table">
        <thead><tr><th>The best move was</th><th>Chances</th><th>Seen</th><th>Rate</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${recent.length ? `<ul class="lesson-log">${recent.map((r) => `<li><span class="dossier-muted">Lesson ${esc(r.date)}:</span> ${lessonLine(r)}</li>`).join("")}</ul>` : ""}
      ${
        canTeach
          ? `<div class="lesson-start dossier-no-print">
              <p>The lesson "Something or nothing?" mixes chances this player missed with positions where nothing was there. The player must say which is which.</p>
              <button type="button" data-lesson-start>Start the lesson</button>
              <button type="button" class="btn-quiet" data-lesson-print>Print it</button>
            </div>`
          : `<p class="dossier-muted dossier-no-print">More analyzed games are needed to build a lesson from them.</p>`
      }
    </section>`;
}

/** One position. `answer` is what the player said, once they have said it. */
export function renderLessonStep(items: LessonPosition[], index: number, answer?: boolean): string {
  const p = items[index];
  const last = p.last ? ` The last move was ${esc(p.last.san)}.` : "";
  const right = answer === p.chance;
  return `
    <p class="lesson-count">Position ${index + 1} of ${items.length}</p>
    <div class="lesson-board" role="img" aria-label="${toMove(p)}. Position: ${esc(p.fen)}">${board(p)}</div>
    <p><strong>${toMove(p)}.</strong>${last}</p>
    ${
      answer === undefined
        ? `<div class="lesson-actions">
            <button type="button" data-lesson-say="yes">Something is there</button>
            <button type="button" class="btn-quiet" data-lesson-say="no">Nothing special</button>
          </div>`
        : `<p role="status"><strong>${right ? "Right." : p.chance ? "Missed." : "False alarm."}</strong> ${esc(answerText(p))}</p>
          ${p.chance ? `<p class="dossier-muted">${KIND_INFO[p.kind].ask}</p>` : ""}
          <div class="lesson-actions">
            <button type="button" data-lesson-next>${index + 1 < items.length ? "Next position" : "See the result"}</button>
          </div>`
    }`;
}

export function renderLessonEnd(result: LessonResult): string {
  const missed = result.chances - result.seen;
  const advice =
    missed > result.falseAlarms
      ? "This player looks too little. Before each move, ask what the last move changed."
      : result.falseAlarms > missed
        ? "This player sees chances that are not there. Before a sharp move, ask what the opponent answers."
        : missed === 0
          ? "Everything was right. Try the next lesson with less time for each position."
          : "Both kinds of error came up equally. Slow down and name one reason for each answer.";
  return `
    <p class="lesson-count">Result</p>
    <p><strong>${lessonLine(result)}.</strong></p>
    <p>${advice}</p>
    <div class="lesson-actions"><button type="button" data-lesson-close>Done</button></div>`;
}

/** Two printed pages: the positions for the player, the answers for the coach. */
export function renderWorksheet(username: string, items: LessonPosition[]): string {
  return `
    <article class="worksheet" aria-hidden="true">
      <h2>Something or nothing?</h2>
      <p>${esc(username)}: each position is from one of your games. Decide if there is a chance. If there is, write the move.</p>
      <ol class="worksheet-grid">
        ${items.map((p) => `<li><span>${toMove(p)}</span>${board(p)}<span>Something: ____________</span><span>Nothing special &#9633;</span></li>`).join("")}
      </ol>
      <section class="worksheet-answers">
        <h2>Answers for the coach</h2>
        <ol>${items.map((p) => `<li>${esc(answerText(p))}${p.chance ? ` Ask: "${KIND_INFO[p.kind].ask}"` : ""}</li>`).join("")}</ol>
      </section>
    </article>`;
}
