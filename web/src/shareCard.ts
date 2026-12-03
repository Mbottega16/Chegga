// Chegga Web — 1-Click Shareable Game Review Card Generator
//
// Creates a high-res (1200x675 16:9) graphic card badge summarizing the game review:
// player names, ratings, result, opening, accuracy score, move quality breakdown,
// advantage flow curve, and key turning point.
//
// Pure data parsing is separated from canvas rendering so unit tests run cleanly
// under Node without DOM dependencies.

import { Chess } from "chess.js";
import { getClassColor, getClassGlyph } from "./classificationColors";
import { computeStorylineMoments, type ReviewGame } from "./gameReview";
import { pawnsText } from "./labFormat";
import { formatAccuracy, reviewerAccuracy } from "./reviewInsights";

export interface QualityTallyItem {
  tier: string;
  label: string;
  count: number;
  glyph: string;
  color: string;
}

export interface ShareCardData {
  white: string;
  whiteRating?: string;
  black: string;
  blackRating?: string;
  result: string;
  opening: string;
  accuracy?: number; // the review screen's score; undefined when nothing was graded
  avgCentipawnLoss: number;
  totalMoves: number;
  tallies: QualityTallyItem[];
  highlightMoment?: {
    moveNotation: string;
    headline: string;
    badge: string;
    color: string;
  };
  evalScores: number[]; // Clamped to [-8, +8] white advantage
}

export interface ShareCardOptions {
  whiteName?: string;
  blackName?: string;
  whiteRating?: string;
  blackRating?: string;
  result?: string;
  opening?: string;
  avgCentipawnLoss?: number;
}

const TIER_ORDER = ["brilliant", "best", "excellent", "good", "inaccuracy", "mistake", "blunder"] as const;

const TIER_LABELS: Record<string, string> = {
  brilliant: "Brilliant",
  best: "Best",
  excellent: "Excellent",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

/** Extracts pure shareable metadata and metrics from a ReviewGame. */
export function buildShareCardData(review: ReviewGame, options: ShareCardOptions = {}): ShareCardData {
  let white = options.whiteName;
  let black = options.blackName;
  let result = options.result;
  let opening = options.opening;
  let whiteRating = options.whiteRating;
  let blackRating = options.blackRating;

  try {
    const chess = new Chess();
    if (review.pgn) {
      chess.loadPgn(review.pgn);
      const headers = chess.header();
      if (!white) white = headers["White"] || (review.humanColor === "white" ? "You" : "Opponent");
      if (!black) black = headers["Black"] || (review.humanColor === "black" ? "You" : "Opponent");
      if (!result) result = headers["Result"] || "*";
      if (!opening) opening = headers["Opening"] || "";
      if (!whiteRating && headers["WhiteElo"]) whiteRating = headers["WhiteElo"];
      if (!blackRating && headers["BlackElo"]) blackRating = headers["BlackElo"];
    }
  } catch {
    // Fall back to defaults
  }

  white = white || (review.humanColor === "white" ? "You" : "Opponent");
  black = black || (review.humanColor === "black" ? "You" : "Opponent");
  result = result || "*";
  opening = opening || "";

  // Human steps analysis
  const humanSteps = review.steps.filter((s) => s.isHuman);
  const scoredSteps = humanSteps.filter((s) => s.centipawnLoss !== undefined);
  const totalCp = scoredSteps.reduce((sum, s) => sum + (s.centipawnLoss ?? 0), 0);
  const computedAvgCp = scoredSteps.length ? Math.round(totalCp / scoredSteps.length) : 0;
  const avgCentipawnLoss = options.avgCentipawnLoss ?? computedAvgCp;
  const accuracy = reviewerAccuracy(review);

  // Tallies
  const counts: Record<string, number> = {};
  for (const s of humanSteps) {
    if (s.classification) {
      counts[s.classification] = (counts[s.classification] ?? 0) + 1;
    }
  }

  const tallies: QualityTallyItem[] = TIER_ORDER.map((tier) => ({
    tier,
    label: TIER_LABELS[tier] ?? tier,
    count: counts[tier] ?? 0,
    glyph: getClassGlyph(tier),
    color: getClassColor(tier),
  })).filter((t) => t.count > 0);

  // Storyline moments & turning point highlight
  const moments = computeStorylineMoments(review);
  let highlightMoment: ShareCardData["highlightMoment"];
  if (moments.length > 0) {
    // Prioritize brilliant or blunder/swing turning points
    const topMoment =
      moments.find((m) => m.classification === "brilliant") ||
      moments.find((m) => m.badge.includes("Turn") || m.badge.includes("Swing")) ||
      moments[0];
    if (topMoment) {
      const moveNotation = `${topMoment.moveNumber}${topMoment.side === "white" ? "." : "..."} ${topMoment.san}`;
      highlightMoment = {
        moveNotation,
        headline: topMoment.headline,
        badge: topMoment.badge,
        color: topMoment.classification ? getClassColor(topMoment.classification) : "#ededed",
      };
    }
  }

  // Eval curve scores (clamped [-8, +8])
  let prevScore = 0;
  const evalScores: number[] = review.steps.map((step) => {
    if (step.evalAfterMate !== undefined) {
      prevScore = step.evalAfterMate > 0 ? 8 : -8;
    } else if (step.evalAfterCp !== undefined) {
      prevScore = Math.max(-8, Math.min(8, step.evalAfterCp / 100));
    }
    return prevScore;
  });

  return {
    white,
    whiteRating,
    black,
    blackRating,
    result,
    opening,
    accuracy,
    avgCentipawnLoss,
    totalMoves: Math.ceil(review.steps.length / 2),
    tallies,
    highlightMoment,
    evalScores,
  };
}

// The card follows web/DESIGN.md: flat graphite, hairlines instead of boxes,
// IBM Plex, and gold only on the wordmark. A canvas can't read CSS tokens.
const CARD = {
  bg: "#0b0b0c",
  text: "#ededed",
  muted: "#a3a3a8",
  line: "#2c2c2f",
  gold: "#e3a857",
  whiteSide: "rgba(237, 237, 237, 0.16)",
  blackSide: "rgba(242, 85, 90, 0.2)",
} as const;

const sans = (weight: number, px: number) => `${weight} ${px}px 'IBM Plex Sans', system-ui, sans-serif`;
const mono = (weight: number, px: number) => `${weight} ${px}px 'IBM Plex Mono', ui-monospace, monospace`;

/** "Turning Point (Blunder)" -> a label and a plain sentence. */
export function cardMoment(headline: string): { label: string; text: string } {
  const turn = /^Turning Point \((.*)\)$/.exec(headline);
  if (!turn) return { label: "Key move", text: headline };
  const inner = turn[1]!;
  return { label: "Turning point", text: /^[\d.]+ pawns?$/.test(inner) ? `A swing of ${inner}` : inner };
}

/** Draws the card graphic onto a 2D canvas context. */
export function drawShareCard(ctx: CanvasRenderingContext2D, data: ShareCardData, width = 1200, height = 675): void {
  const edge = 48;
  const right = width - edge;

  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = CARD.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const text = (value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  };

  ctx.save();
  ctx.fillStyle = CARD.bg;
  ctx.fillRect(0, 0, width, height);

  // Header
  text("Chegga", edge, 64, sans(700, 26), CARD.gold);
  const brandWidth = ctx.measureText("Chegga").width;
  text("Game review", edge + brandWidth + 16, 64, sans(500, 16), CARD.muted);
  text("chegga-web.vercel.app", right, 64, sans(400, 14), CARD.muted, "right");
  line(edge, 88, right, 88);

  // Players, result, opening
  const whiteText = data.white + (data.whiteRating ? ` (${data.whiteRating})` : "");
  const blackText = data.black + (data.blackRating ? ` (${data.blackRating})` : "");
  text(whiteText, edge, 132, sans(600, 28), CARD.text);
  const whiteWidth = ctx.measureText(whiteText).width;
  text("vs", edge + whiteWidth + 16, 132, sans(400, 18), CARD.muted);
  text(blackText, edge + whiteWidth + 56, 132, sans(600, 28), CARD.text);
  text(data.result, right, 132, mono(600, 22), CARD.text, "right");
  if (data.opening) text(data.opening, edge, 164, sans(400, 16), CARD.muted);
  line(edge, 192, right, 192);

  // Left column: accuracy, then the move grades
  const leftEnd = 488;
  text("Accuracy", edge, 228, sans(500, 15), CARD.muted);
  const graded = data.accuracy !== undefined;
  text(graded ? `${formatAccuracy(data.accuracy!)}%` : "—", edge, 304, mono(600, 72), CARD.text);
  const detail = graded ? `Average loss ${pawnsText(data.avgCentipawnLoss)} a move · ${data.totalMoves} moves` : `Not graded · ${data.totalMoves} moves`;
  text(detail, edge, 336, sans(400, 15), CARD.muted);
  line(edge, 360, leftEnd, 360);
  text("Your moves", edge, 392, sans(500, 15), CARD.muted);

  let tallyY = 424;
  for (const item of data.tallies) {
    ctx.fillStyle = item.color;
    roundRect(ctx, edge, tallyY - 15, 28, 20, 4);
    ctx.fill();
    text(item.glyph, edge + 14, tallyY, mono(600, 12), "#000000", "center");
    text(item.label, edge + 44, tallyY, sans(500, 15), CARD.text);
    text(`${item.count}`, leftEnd, tallyY, mono(600, 15), CARD.text, "right");
    tallyY += 28;
    if (tallyY > height - 32) break;
  }
  line(524, 216, 524, height - 48);

  // Right column: evaluation over the game
  const graphX = 560;
  const graphW = right - graphX;
  const graphTop = 252;
  const graphH = 188;
  const midY = graphTop + graphH / 2;
  text("Evaluation", graphX, 228, sans(500, 15), CARD.muted);
  text("White above the line, Black below", right, 228, sans(400, 13), CARD.muted, "right");
  line(graphX, midY, right, midY);

  const n = data.evalScores.length;
  if (n > 1) {
    const pts = data.evalScores.map((score, i) => {
      const x = graphX + (i / (n - 1)) * graphW;
      const y = midY - (score / 8) * (graphH / 2);
      return { x, y: Math.max(graphTop, Math.min(graphTop + graphH, y)) };
    });
    const area = (fill: string, clamp: (y: number) => number) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x, midY);
      for (const p of pts) ctx.lineTo(p.x, clamp(p.y));
      ctx.lineTo(pts[pts.length - 1]!.x, midY);
      ctx.closePath();
      ctx.fill();
    };
    area(CARD.whiteSide, (y) => Math.min(midY, y));
    area(CARD.blackSide, (y) => Math.max(midY, y));

    ctx.strokeStyle = CARD.text;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  line(graphX, 472, right, 472);

  // The one moment worth looking at
  if (data.highlightMoment) {
    const hm = data.highlightMoment;
    const moment = cardMoment(hm.headline);
    text(moment.label, graphX, 508, sans(500, 15), CARD.muted);
    text(hm.moveNotation, graphX, 556, mono(600, 28), hm.color);
    text(moment.text, graphX, 592, sans(400, 18), CARD.text);
  } else {
    text("Turning point", graphX, 508, sans(500, 15), CARD.muted);
    text("No single move swung this game.", graphX, 548, sans(400, 18), CARD.text);
  }
  ctx.restore();
}

/** Draws rounded rectangle path onto context. */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** In browser: renders the review card onto a newly created or provided HTML5 canvas. */
export function renderReviewCardCanvas(
  review: ReviewGame,
  options: ShareCardOptions = {},
  targetCanvas?: HTMLCanvasElement,
): HTMLCanvasElement {
  const canvas = targetCanvas || document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not acquire 2D canvas context");

  const data = buildShareCardData(review, options);
  drawShareCard(ctx, data, 1200, 675);
  return canvas;
}

/** Converts canvas to a PNG Blob. */
export async function shareCardToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to export canvas to PNG blob"));
    }, "image/png");
  });
}

/** Copies the rendered canvas directly into the visitor's clipboard as an image (where supported). */
export async function copyReviewCardImage(canvas: HTMLCanvasElement): Promise<boolean> {
  try {
    const blob = await shareCardToBlob(canvas);
    if (typeof ClipboardItem !== "undefined" && navigator?.clipboard?.write) {
      const item = new ClipboardItem({ "image/png": blob });
      await navigator.clipboard.write([item]);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Triggers an immediate browser download of the card as a high-res PNG file. */
export function downloadReviewCardImage(canvas: HTMLCanvasElement, filename = "chegga-game-review.png"): void {
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
