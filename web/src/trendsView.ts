// Chegga Web — rendering for trends.ts (the "Trends over time" Studio Lab tool)
//
// Shows your per-game review accuracy and (when a tactic focus is active or
// picked) its mistake rate per 100 moves as one accessible SVG chart and one
// game-by-game table with Review buttons. Pure: returns HTML.

import { formatAccuracy } from "./reviewInsights";
import { esc, shortDate, decimal, plural } from "./labFormat";
import { isColorblindPalette } from "./classificationColors";
import { focusDay, type FocusRecord } from "./focusPlan";
import type { TrendSeries } from "./trends";

const CHART_W = 520;
const CHART_H = 168;
const PAD_X = 34;
const PAD_Y = 24;

function seriesColors(): { acc: string; focus: string; grid: string; axis: string } {
  return isColorblindPalette()
    ? { acc: "#1565c0", focus: "#b23a00", grid: "#262628", axis: "#8c8c91" }
    : { acc: "#4ade80", focus: "#f2a13f", grid: "#262628", axis: "#8c8c91" };
}

function chartAltText(series: TrendSeries): string {
  const pts = series.points;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const mean = series.meanAccuracy !== undefined ? formatAccuracy(series.meanAccuracy) : formatAccuracy(last.accuracy);
  const accPart = `Accuracy over ${plural(pts.length, "analyzed game", "analyzed games")}: ${formatAccuracy(first.accuracy)}% in the earliest game, ${formatAccuracy(last.accuracy)}% in the latest game, average ${mean}%.`;
  if (series.focusLabel && first.focusRatePer100 !== undefined && last.focusRatePer100 !== undefined) {
    return `${accPart} ${series.focusLabel}: ${decimal(first.focusRatePer100)} to ${decimal(last.focusRatePer100)} per 100 moves.`;
  }
  return accPart;
}

function renderChart(series: TrendSeries): string {
  const pts = series.points;
  if (pts.length < 2) {
    return `<p class="status-line">Analyze at least two games to draw a trend line here.</p>`;
  }

  const c = seriesColors();
  const x = (i: number) => PAD_X + (i / (pts.length - 1)) * (CHART_W - PAD_X * 2);
  const yAcc = (acc: number) => CHART_H - PAD_Y - (Math.max(0, Math.min(100, acc)) / 100) * (CHART_H - PAD_Y * 2);

  const accPath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${yAcc(p.accuracy).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const lastAcc = formatAccuracy(last.accuracy);

  const trackedPts = series.focusMotifId
    ? pts.map((p, i) => ({ i, rate: p.focusRatePer100 })).filter((p): p is { i: number; rate: number } => p.rate !== undefined)
    : [];
  let focusPath = "";
  if (trackedPts.length >= 2) {
    const maxRate = Math.max(10, ...trackedPts.map((p) => p.rate)) * 1.1;
    const yRate = (rate: number) => CHART_H - PAD_Y - (rate / maxRate) * (CHART_H - PAD_Y * 2);
    focusPath = trackedPts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${x(p.i).toFixed(1)} ${yRate(p.rate).toFixed(1)}`).join(" ");
  }

  let startLine = "";
  if (series.focusStartDate) {
    const startSec = new Date(series.focusStartDate + "T00:00:00").getTime() / 1000;
    if (startSec >= pts[0].endTime && startSec <= last.endTime) {
      const idx = pts.findIndex((p) => p.endTime >= startSec);
      const sx = idx <= 0 ? x(0) : (x(idx - 1) + x(idx)) / 2;
      startLine = `
        <line x1="${sx.toFixed(1)}" y1="${PAD_Y}" x2="${sx.toFixed(1)}" y2="${CHART_H - PAD_Y}" stroke="${c.axis}" stroke-width="1" stroke-dasharray="3 3"/>
        <text x="${sx.toFixed(1)}" y="${PAD_Y - 6}" font-size="10" fill="${c.axis}" font-family="IBM Plex Mono, monospace" text-anchor="middle">focus start</text>`;
    }
  }

  const gridLines = [0, 50, 100]
    .map((v) => {
      const gy = yAcc(v).toFixed(1);
      return `
        <line x1="${PAD_X}" y1="${gy}" x2="${CHART_W - PAD_X}" y2="${gy}" stroke="${c.grid}" stroke-width="1"/>
        <text x="${PAD_X - 6}" y="${Number(gy) + 3}" font-size="10" fill="${c.axis}" font-family="IBM Plex Mono, monospace" text-anchor="end">${v}%</text>`;
    })
    .join("");

  const alt = chartAltText(series);
  const legendFocus =
    focusPath && series.focusLabel
      ? ` &nbsp; <span style="color:${c.focus}">╌ ${esc(series.focusLabel.toLowerCase())} / 100 moves</span>`
      : "";

  return `
    <svg viewBox="0 0 ${CHART_W} ${CHART_H}" width="100%" style="max-width:${CHART_W}px" role="img" aria-label="${esc(alt)}">
      <title>${esc(alt)}</title>
      ${gridLines}
      ${startLine}
      ${focusPath ? `<path d="${focusPath}" fill="none" stroke="${c.focus}" stroke-width="1.5" stroke-dasharray="4 3" stroke-linecap="round"/>` : ""}
      <path d="${accPath}" fill="none" stroke="${c.acc}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${x(pts.length - 1).toFixed(1)}" cy="${yAcc(last.accuracy).toFixed(1)}" r="4" fill="${c.acc}" data-trend-latest-acc="${lastAcc}"/>
      <text x="${PAD_X}" y="${CHART_H - 6}" font-size="10" fill="${c.axis}" font-family="IBM Plex Mono, monospace" text-anchor="start">${esc(shortDate(pts[0].endTime))}</text>
      <text x="${CHART_W - PAD_X}" y="${CHART_H - 6}" font-size="10" fill="${c.axis}" font-family="IBM Plex Mono, monospace" text-anchor="end">${esc(shortDate(last.endTime))}</text>
    </svg>
    <p class="trends-legend status-line"><span style="color:${c.acc}">━ accuracy (%)</span>${legendFocus}</p>`;
}

function renderFocusSummary(series: TrendSeries, activeFocus: FocusRecord | null): string {
  if (!activeFocus || !series.focusProgress) return "";
  const day = focusDay(activeFocus);
  const dayText = day.over ? "14 days complete" : `Day ${day.day} of ${day.of}`;
  const label = series.focusLabel ?? activeFocus.motifId;
  return `
    <div class="trends-focus">
      <p class="trends-focus-head"><strong>Fortnight focus: ${esc(label)}</strong> · <span>${dayText}</span></p>
      <p class="status-line">${esc(series.focusProgress.text)}</p>
    </div>`;
}

function renderTable(series: TrendSeries): string {
  const showFocusCol = !!series.focusMotifId;
  const focusColHead = showFocusCol
    ? `<th scope="col" class="trends-num-col" title="${esc(series.focusLabel ?? "Focus")} per 100 moves">Focus / 100</th>`
    : "";
  const rows = [...series.points]
    .reverse()
    .map((p, idx) => {
      const opp = p.opponent ? esc(p.opponent) : "Unknown opponent";
      const rateCell = showFocusCol
        ? `<td class="trends-num-col">${p.focusRatePer100 !== undefined ? decimal(p.focusRatePer100) : "—"}</td>`
        : "";
      const latestAttr = idx === 0 ? ' data-trends-latest="true"' : "";
      const acc = formatAccuracy(p.accuracy);
      return `
        <tr${latestAttr}>
          <td>${esc(shortDate(p.endTime))}</td>
          <td>${opp}</td>
          <td class="trends-num-col">${acc}%</td>
          ${rateCell}
          <td><button type="button" class="btn-quiet trends-review-btn" data-review-game="${esc(p.gameId)}">Review</button></td>
        </tr>`;
    })
    .join("");

  return `
    <div class="trends-table-wrap">
      <table class="trends-table">
        <caption>Game-by-game accuracy and focus mistake rate, newest first</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Opponent</th>
            <th scope="col" class="trends-num-col">Accuracy</th>
            ${focusColHead}
            <th scope="col">Review</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export function renderTrends(series: TrendSeries, activeFocus: FocusRecord | null): string {
  if (!series.points.length) {
    return `<p class="status-line">Analyze games to see your accuracy and focus rate over time.</p>`;
  }

  const latest = series.latestAccuracy !== undefined ? formatAccuracy(series.latestAccuracy) : "—";
  const mean = series.meanAccuracy !== undefined ? formatAccuracy(series.meanAccuracy) : "—";
  const floorNote = !series.enoughGames
    ? `<p class="status-line">Not enough games yet (${series.points.length} of ${series.minGames} analyzed) to call a trend.</p>`
    : "";

  return `
    <div class="trends-headline">
      <div class="trends-stat">
        <span class="trends-num" data-trend-latest-acc="${latest}">${latest}%</span>
        <span class="trends-cap">latest game accuracy</span>
      </div>
      <div class="trends-stat">
        <span class="trends-num">${mean}%</span>
        <span class="trends-cap">average across ${plural(series.points.length, "game", "games")}</span>
      </div>
    </div>
    ${floorNote}
    ${renderFocusSummary(series, activeFocus)}
    ${renderChart(series)}
    ${renderTable(series)}
  `;
}
