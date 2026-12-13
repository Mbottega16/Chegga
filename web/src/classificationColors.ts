// Chegga Web — shared move-quality color palette
//
// Default palette reused exactly from Chegga's own frontend (`Chegga/
// frontend/src/lib/classification.ts`) so a color means the same thing
// in both products. Categorical (identity: which quality tier), fixed
// hue order — shared by profileView.ts's move-quality bar and
// openingBoard.ts's move coloring so the two don't drift into two
// different palettes for the same idea.
//
// A second, colorblind-safe palette was added as a direct request: the
// default green→yellow→red ramp is the exact axis deuteranopia/
// protanopia (the common red-green forms) collapse, so a real
// alternative needs a different hue *direction*, not just different
// shades of the same one -- this scale runs blue→orange instead, with
// each step also getting a real hue change (not just a lightness/
// saturation change) so adjacent tiers stay distinguishable without
// relying on the color axis that's actually impaired.

export const CLASSIFICATION_ORDER = ["best", "excellent", "good", "inaccuracy", "mistake", "blunder"];

const CLASS_COLOR_DEFAULT: Record<string, string> = {
  brilliant: "#82d1ed", // sky blue -- a "best" move that's also a real sacrifice, see candidateMoves.ts's isSacrifice()
  best: "#4caf50",
  excellent: "#8bc34a",
  good: "#cddc39",
  inaccuracy: "#ffb300",
  mistake: "#fb8c00",
  blunder: "#e53935",
  miss: "#c4648c", // muted rose -- a gift from the opponent left on the board (review-only, see gameReview.ts missedChance)
  book: "#ded2ba", // parchment
};

const CLASS_COLOR_COLORBLIND: Record<string, string> = {
  brilliant: "#4ce6c7", // mint -- kept off both the blue and the orange ramp under simulated deuteranopia/protanopia
  best: "#1565c0", // deep blue
  excellent: "#4fa8e0", // light blue
  good: "#8ec7e8", // pale blue
  inaccuracy: "#f2c14e", // gold (deliberately between the two hue families, reads as neutral-caution either way)
  mistake: "#e8842c", // orange
  blunder: "#b23a00", // deep burnt orange
  miss: "#cf5980", // rose -- its own hue, off both the blue and the orange ramp
  book: "#b69c68", // tan
};

/** The dark edge around every grade color on the board (tint frame, arrow
 * casing, ring). Several grade colors, the greens above all, sit close to a
 * board square in lightness, so the edge is what keeps the shape readable
 * (WCAG 1.4.11). Same value as `--grade-edge` in style.css. */
export const GRADE_EDGE = "#0e0e0f";

/** The book-move mark: an open book on a 16×16 grid, filled with the text
 * color. Drawn rather than an emoji so it looks the same on every device. */
export const BOOK_ICON_PATH =
  "M1.5 3.6C3.6 2.5 5.8 2.6 7.4 3.9V13.4C5.8 12.3 3.6 12.2 1.5 13.2Z" +
  "M14.5 3.6C12.4 2.5 10.2 2.6 8.6 3.9V13.4C10.2 12.3 12.4 12.2 14.5 13.2Z";

/** The book mark as inline SVG, sized to the surrounding text. */
export const BOOK_ICON_SVG = `<svg class="glyph-icon" viewBox="0 0 16 16" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false"><path d="${BOOK_ICON_PATH}"/></svg>`;

/** Compact pixelated annotations / glyphs for each move quality tier.
 * Values are HTML: text marks, or inline SVG for the book move.
 * Matches standard chess punctuation (NAG notation) and pixel aesthetics. */
export const MOVE_QUALITY_GLYPHS: Record<string, string> = {
  brilliant: "!!",
  best: "!",
  excellent: "✦",
  good: "✓",
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
  miss: "✗",
  book: BOOK_ICON_SVG, // a drawn open book, not an emoji (owner, 2026-12-07)
};

/** Full titles for UI tooltips, summaries, and screen readers. */
export const MOVE_QUALITY_TITLES: Record<string, string> = {
  brilliant: "Brilliant",
  best: "Best",
  excellent: "Excellent",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
  miss: "Miss",
  book: "Book Move",
};

export const ALL_CLASSIFICATIONS = [
  "brilliant",
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
  "miss",
  "book",
];

/** Kept exported for any code that genuinely wants the default palette
 * specifically (none currently does) -- real consumers should call
 * getClassColor() so they follow the viewer's actual setting. */
export const CLASS_COLOR = CLASS_COLOR_DEFAULT;

const STORAGE_KEY = "chegga-web:colorblind-palette";

function loadColorblindSetting(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

let colorblindEnabled = loadColorblindSetting();

export function isColorblindPalette(): boolean {
  return colorblindEnabled;
}

export function setColorblindPalette(enabled: boolean): void {
  colorblindEnabled = enabled;
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // best-effort only -- private browsing / blocked storage just means the choice doesn't persist
  }
}

/** Returns the glyph for this move quality tier, as HTML (the book move is
 * inline SVG). Put it into markup, never into plain text, SVG <text> or a canvas. */
export function getClassGlyph(key: string): string {
  return MOVE_QUALITY_GLYPHS[key] ?? "";
}

/** The real accessor every consumer should use instead of indexing
 * CLASS_COLOR directly, so a palette toggle actually takes effect
 * everywhere without each call site tracking the setting itself. */
export function getClassColor(key: string): string {
  const palette = colorblindEnabled ? CLASS_COLOR_COLORBLIND : CLASS_COLOR_DEFAULT;
  return palette[key] ?? CLASS_COLOR_DEFAULT[key];
}
