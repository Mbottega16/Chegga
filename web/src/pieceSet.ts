// Chegga Web — swappable chess piece set.
//
// The boards originally rendered pieces as Unicode glyphs only (a
// deliberate "original art, not reproduced" call). Since then: two real
// SVG sets (Cburnett, Merida) bundled from the freely-licensed sets
// Lichess ships -- see public/piece/COPYING.md for authors + GPLv2+
// license -- and a third, "Modern", drawn from scratch for this project
// (flat geometric primitives, no external source -- see COPYING.md) so
// there's a set with zero licensing question by construction. Plus the
// original Unicode glyphs as "Classic". Default is Cburnett (timeless Staunton).
// Per-viewer localStorage, same tier as board theme / sound.

import { AUTO_LOOK, lookSite } from "./autoLook";

export type PieceSetId = "chegga" | "mpchess" | "cburnett" | "merida" | "modern" | "pixel" | "unicode";
/** "auto": no choice made; the pieces follow the connected account (autoLook.ts). */
export type PieceChoice = PieceSetId | "auto";

const KEY = "chegga-web:piece-set";
const CHOSEN: PieceSetId[] = ["chegga", "mpchess", "cburnett", "merida", "pixel", "unicode"];

export const PIECE_SET_OPTIONS: { id: PieceChoice; label: string }[] = [
  { id: "auto", label: "Automatic (matches your account)" },
  { id: "chegga", label: "Chegga" },
  { id: "mpchess", label: "Bold (mpchess)" },
  { id: "cburnett", label: "Staunton (Timeless Classic)" },
  { id: "merida", label: "Merida (Master)" },
  { id: "pixel", label: "Pixel (Retro)" },
  { id: "unicode", label: "Classic (Text)" },
];

export const PIECE_GLYPH: Record<string, string> = {
  wp: "♙", wn: "♘", wb: "♗", wr: "♖", wq: "♕", wk: "♔",
  bp: "♟", bn: "♞", bb: "♝", br: "♜", bq: "♛", bk: "♚",
};

/** What the visitor picked in Customize, or "auto" when they never did.
 * (The old hidden "modern" value counts as no choice.) */
export function getPieceChoice(): PieceChoice {
  try {
    const v = localStorage.getItem(KEY) as PieceSetId | null;
    if (v && CHOSEN.includes(v)) return v;
  } catch {
    /* ignore */
  }
  return "auto";
}

/** The set every board draws with: the visitor's choice, else the account's. */
export function getPieceSet(): PieceSetId {
  const choice = getPieceChoice();
  return choice === "auto" ? AUTO_LOOK[lookSite()].pieces : choice;
}

export function setPieceSet(id: PieceChoice): void {
  try {
    if (id === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}

/** URL for one piece's image in the active (or given) set, or null for the
 * Unicode set. `color` is "w"|"b", `type` is "p".."k" (chess.js style). */
export function pieceImgUrl(color: string, type: string, set: PieceSetId = getPieceSet()): string | null {
  if (set === "unicode") return null;
  const ext = set === "pixel" ? "png" : "svg";
  return `${import.meta.env.BASE_URL}piece/${set}/${color}${type.toUpperCase()}.${ext}`;
}

/** Piece markup for an HTML board square (playBoard.ts). Returns an <img>
 * for the SVG sets, or the original <span class="play-piece ..."> for
 * Unicode so all the existing gradient/stroke styling still applies. */
export function playPieceHtml(
  color: string,
  type: string,
  opts: { dim?: boolean; ghost?: boolean } = {},
): string {
  const dimStyle = opts.dim ? "opacity:0.35" : "";
  const url = pieceImgUrl(color, type);
  if (url) {
    const cls = opts.ghost ? "piece-img piece-img-ghost" : "piece-img";
    return `<img class="${cls}" src="${url}" alt="" draggable="false" style="${dimStyle}" />`;
  }
  const glyph = PIECE_GLYPH[color + type] ?? "";
  const colorClass = color === "w" ? "play-piece-white" : "play-piece-black";
  const extra = opts.ghost ? "" : ` style="${dimStyle}"`;
  return `<span class="play-piece ${colorClass}"${extra}>${glyph}</span>`;
}

/** Piece markup for the SVG opening-explorer board (openingBoard.ts):
 * an <image> for the SVG sets, else a <text> glyph. `cx`/`cy` are the
 * square centre in the SVG's own coordinate space. */
export function svgPiecePart(
  color: string,
  type: string,
  cx: number,
  cy: number,
  square: number,
  opacity: number,
  glyphFill: string,
): string {
  const url = pieceImgUrl(color, type);
  if (url) {
    const s = square * 0.9;
    return `<image href="${url}" x="${(cx - s / 2).toFixed(1)}" y="${(cy - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" opacity="${opacity}" />`;
  }
  const glyph = PIECE_GLYPH[color + type] ?? "";
  return `<text x="${cx}" y="${cy + 12}" font-size="38" text-anchor="middle" fill="${glyphFill}" opacity="${opacity}">${glyph}</text>`;
}
