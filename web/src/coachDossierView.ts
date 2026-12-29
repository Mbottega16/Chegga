// Chegga Web — printable 1-page Coach Dossier view
//
// Pure HTML renderer: no DOM listeners or storage writes here. main.ts attaches
// click/input handlers for print, jump-to-review, note editing, and removal.
// Styled in lab.css using design tokens (IBM Plex, flat dividers, no emoji).

import type { CoachDossier, DossierLeak, FlaggedMoment } from "./coachDossier";
import { renderMiniBoardSvg } from "./miniBoardSvg";
import { getClassColor, getClassGlyph } from "./classificationColors";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function signed(n: number): string {
  const fixed = Math.abs(n).toFixed(1);
  if (fixed === "0.0") return "0.0";
  return `${n > 0 ? "+" : "−"}${fixed}`;
}

function renderLeakRow(leak: DossierLeak, index: number): string {
  const pkHtml = leak.pk
    ? `<span class="dossier-pk">${esc(leak.pk.node.code)} ${esc(leak.pk.node.name)}${
        leak.pk.prereqs.length
          ? ` · prereq: ${leak.pk.prereqs.map((p) => esc(`${p.code} ${p.name}`)).join(", ")}`
          : ""
      }</span>`
    : "";
  const examples = leak.examples
    .map((ex) => {
      const board = renderMiniBoardSvg(ex.fenBefore, ex.sideToMove);
      const moveLabel = `${ex.moveNumber}${ex.sideToMove === "white" ? "." : "..."} ${ex.san}`;
      const best = ex.bestMoveSan ? ` → best ${ex.bestMoveSan}` : "";
      const loss = (ex.centipawnLoss / 100).toFixed(1);
      return `
        <button type="button" class="dossier-ex-btn" data-dossier-open-game="${esc(ex.gameId)}" data-dossier-open-ply="${ex.ply}">
          <span class="dossier-ex-board" aria-hidden="true">${board}</span>
          <span class="dossier-ex-meta">
            <strong>${esc(moveLabel)}</strong>
            <span class="dossier-ex-sub">−${loss} pawns${esc(best)}</span>
          </span>
        </button>`;
    })
    .join("");
  return `
    <li class="dossier-leak">
      <div class="dossier-leak-head">
        <span class="dossier-leak-rank">#${index + 1}</span>
        <div class="dossier-leak-title">
          <strong>${esc(leak.label)}</strong>
          ${pkHtml}
        </div>
        <span class="dossier-leak-cost">−${leak.totalLossPawns.toFixed(1)} pawns <span class="dossier-muted">(${leak.count}×, avg ${leak.avgLossPawns.toFixed(1)})</span></span>
      </div>
      <p class="dossier-leak-advice">${esc(leak.advice)}</p>
      ${examples ? `<div class="dossier-ex-grid">${examples}</div>` : ""}
    </li>`;
}

function renderProofSection(dossier: CoachDossier): string {
  const proof = dossier.proof;
  if (!proof) {
    return `
      <section class="dossier-block">
        <h3>Did training work? (Control comparison)</h3>
        <p class="dossier-muted">No 14-day focus is active yet. Start a focus in Daily Training to compare your target motif against all other motifs in the same games.</p>
      </section>`;
  }

  const label = dossier.focusLabel ?? proof.motifId;
  const rows =
    proof.target.deltaPer100 !== undefined && proof.control.deltaPer100 !== undefined
      ? `
        <table class="dossier-proof-table">
          <thead>
            <tr>
              <th>Group</th>
              <th>Before</th>
              <th>Since</th>
              <th>Change / 100 moves</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Target: ${esc(label)}</td>
              <td class="mono">${proof.target.before.rate!.toFixed(1)}</td>
              <td class="mono">${proof.target.since.rate!.toFixed(1)}</td>
              <td class="mono">${signed(proof.target.deltaPer100)}</td>
            </tr>
            <tr>
              <td>Control: other motifs</td>
              <td class="mono">${proof.control.before.rate!.toFixed(1)}</td>
              <td class="mono">${proof.control.since.rate!.toFixed(1)}</td>
              <td class="mono">${signed(proof.control.deltaPer100)}</td>
            </tr>
          </tbody>
        </table>
        <p class="dossier-proof-net">
          Net effect: <strong class="mono">${signed(proof.netDeltaPer100!)}</strong> per 100 moves
          ${proof.netCi95 ? `<span class="dossier-muted">(95% CI: <span class="mono">${signed(proof.netCi95[0])}</span> to <span class="mono">${signed(proof.netCi95[1])}</span>)</span>` : ""}
          · Confidence: <strong>${proof.confidence}</strong>
        </p>`
      : "";

  return `
    <section class="dossier-block">
      <h3>Did training work? <span class="dossier-muted">since ${esc(dossier.focusStartDate ?? "")}</span></h3>
      <p class="dossier-proof-summary" data-verdict="${proof.verdict}">${esc(proof.summary)}</p>
      ${rows}
    </section>`;
}

function renderFlaggedMoment(m: FlaggedMoment): string {
  const lastMove: [string, string] | undefined = m.uci.length >= 4 ? [m.uci.slice(0, 2), m.uci.slice(2, 4)] : undefined;
  const board = renderMiniBoardSvg(m.fenBefore, m.side, lastMove);
  const moveLabel = `${m.moveNumber}${m.side === "white" ? "." : "..."} ${m.san}`;
  const glyph = m.classification ? getClassGlyph(m.classification) : "";
  const color = m.classification ? getClassColor(m.classification) : "var(--muted)";
  const best = m.bestMoveSan ? ` · best ${m.bestMoveSan}` : "";
  const topLines = m.candidates
    .slice(0, 3)
    .map((c) => `${c.san} (${c.gapCp === 0 ? "best" : `−${(c.gapCp / 100).toFixed(1)}`})`)
    .join(" · ");

  return `
    <div class="dossier-flag" data-flag-id="${esc(m.id)}">
      <button type="button" class="dossier-flag-board-btn" data-dossier-open-game="${esc(m.gameId)}" data-dossier-open-ply="${m.ply}" aria-label="Open ${esc(moveLabel)} in game review">
        ${board}
      </button>
      <div class="dossier-flag-body">
        <div class="dossier-flag-head">
          <span class="cand-pixel-glyph" style="background:${color}">${glyph}</span>
          <strong>${esc(moveLabel)}</strong>
          <span class="dossier-muted">${esc(best)}</span>
          <button type="button" class="btn-quiet dossier-no-print dossier-flag-remove" data-dossier-remove-flag="${esc(m.id)}">Remove</button>
        </div>
        ${topLines ? `<p class="dossier-flag-lines mono">${esc(topLines)}</p>` : ""}
        <label class="dossier-note-label dossier-no-print" for="note-${esc(m.id)}">Coaching note</label>
        <input type="text" class="dossier-note-input dossier-no-print" id="note-${esc(m.id)}" data-dossier-note="${esc(m.id)}" value="${esc(m.note)}" placeholder="Why this position matters for the student…" />
        ${m.note ? `<p class="dossier-note-print">${esc(m.note)}</p>` : ""}
      </div>
    </div>`;
}

export function renderCoachDossier(dossier: CoachDossier): string {
  const { snapshot } = dossier;
  const ratingText = snapshot.ratingRange
    ? `${snapshot.ratingRange.latest} latest (${snapshot.ratingRange.min}–${snapshot.ratingRange.max})`
    : "—";
  const timeText = snapshot.timeClasses.length ? snapshot.timeClasses.join(", ") : "—";

  const leaksHtml = dossier.topLeaks.length
    ? `<ol class="dossier-leaks">${dossier.topLeaks.map(renderLeakRow).join("")}</ol>`
    : `<p class="dossier-muted">No recurring tactical leaks found yet.</p>`;

  const dnaHtml = dossier.dnaTraits.length
    ? `<p class="dossier-dna"><strong>Mistake pattern:</strong> typical slip happens ${esc(dossier.dnaTraits.join(", "))}.</p>`
    : "";

  const clockHtml = dossier.clockHeadline
    ? `<p><strong>Clock:</strong> ${esc(dossier.clockHeadline)}</p>`
    : `<p class="dossier-muted"><strong>Clock:</strong> no standout time-trouble spike detected.</p>`;

  const timeoutsHtml =
    dossier.timeouts && dossier.timeouts.games > 0
      ? `<p><strong>On-time record:</strong> lost ${dossier.timeouts.lossesOnTime} of ${dossier.timeouts.losses} losses on time (${dossier.timeouts.winsOnTime} wins on time).</p>`
      : "";

  const convertHtml =
    dossier.unconvertedCount > 0 && dossier.unconvertedWorst
      ? `<p><strong>Conversion:</strong> ${dossier.unconvertedCount} winning position${dossier.unconvertedCount === 1 ? "" : "s"} (+2.5 or better) not converted. Worst slip: move ${dossier.unconvertedWorst.slipMoveNumber ?? dossier.unconvertedWorst.peakMoveNumber} (${dossier.unconvertedWorst.result}).</p>`
      : `<p class="dossier-muted"><strong>Conversion:</strong> no unconverted +2.5 games in the analyzed set.</p>`;

  const agendaHtml = dossier.lessonAgenda.map((item) => `<li>${esc(item)}</li>`).join("");

  const flagsHtml = dossier.flaggedMoments.length
    ? `<div class="dossier-flags">${dossier.flaggedMoments.map(renderFlaggedMoment).join("")}</div>`
    : `<p class="dossier-muted">No positions flagged yet. Open any game review, turn on the heat map, and click <strong>Flag for dossier</strong>.</p>`;

  return `
    <article class="dossier-sheet" data-trust="${snapshot.trust}">
      <header class="dossier-header">
        <div>
          <p class="dossier-eyebrow">Coach Diagnostic Dossier</p>
          <h3 class="dossier-student">${esc(snapshot.username || "Student")}</h3>
          <p class="dossier-sub">Generated ${esc(snapshot.generatedDate)} · ${snapshot.gamesAnalyzed} analyzed (${snapshot.gamesSynced} synced) · ${snapshot.movesAnalyzed} own moves</p>
        </div>
        <div class="dossier-header-actions dossier-no-print">
          <button type="button" data-dossier-print>Print / Save PDF</button>
        </div>
      </header>

      <div class="dossier-meta-strip">
        <div><span class="dossier-k">Rating</span><strong class="mono">${esc(ratingText)}</strong></div>
        <div><span class="dossier-k">Controls</span><strong>${esc(timeText)}</strong></div>
        <div><span class="dossier-k">Sample trust</span><strong class="dossier-trust-badge" data-trust="${snapshot.trust}">${snapshot.trust}</strong></div>
      </div>
      <p class="dossier-trust-note">${esc(snapshot.trustNote)}</p>

      <section class="dossier-block">
        <h3>Top 3 leaks (ranked by pawn cost)</h3>
        ${dnaHtml}
        ${leaksHtml}
      </section>

      ${renderProofSection(dossier)}

      <section class="dossier-block">
        <h3>Clock &amp; conversion snapshot</h3>
        ${clockHtml}
        ${timeoutsHtml}
        ${convertHtml}
      </section>

      <section class="dossier-block">
        <h3>Next lesson agenda</h3>
        <ol class="dossier-agenda">${agendaHtml}</ol>
      </section>

      <section class="dossier-block">
        <h3>Flagged teaching moments</h3>
        ${flagsHtml}
      </section>
    </article>`;
}
