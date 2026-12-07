// Chegga Web — board color theme (applies to every PlayBoard at once)
//
// Every PlayBoard instance reads its square colors from the CSS custom
// properties `--board-square-light`/`--board-square-dark` at render time
// (see playBoard.ts) rather than a hardcoded hex — so switching the theme
// here is a two-line `style.setProperty` call, not a re-instantiation of
// every board on the page.

import { AUTO_LOOK, lookSite } from "./autoLook";

const STORAGE_KEY = "chegga-web:board-theme";

// Harbor, not Tan -- Tan/Cburnett is the exact default Lichess ships,
// so a fresh visitor's board looked identical to every other site's
// (2026-08-29 critique #7). Harbor's cool blue-gray also contrasts
// better against the move-quality ring colors (classificationColors.ts)
// than a green theme like Sage would. Existing visitors with a saved
// choice in localStorage are unaffected either way.
const DEFAULT_ID = "harbor";
// Set when the visitor picks a board in Customize. Before 2026-12-07 the
// theme was saved on every visit, so a saved "harbor" without this flag
// is not a choice; any other saved theme is.
const CHOSEN_KEY = "chegga-web:board-theme-chosen";

export interface BoardTheme {
  id: string;
  label: string;
  light: string;
  dark: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  { id: "harbor", label: "Harbor (Chegga)", light: "#d7e3ea", dark: "#3f6a83" },
  { id: "meadow", label: "Meadow (green)", light: "#e6e9c6", dark: "#6e9150" },
  { id: "tan", label: "Tan", light: "#f0d9b5", dark: "#b58863" },
  { id: "forest", label: "Forest", light: "#5c7a4f", dark: "#3a4f31" },
  { id: "slate", label: "Slate", light: "#252c3a", dark: "#18181a" },
  { id: "midnight", label: "Midnight blue", light: "#33415c", dark: "#1a2233" },
  { id: "mono", label: "Monochrome", light: "#3a3f4a", dark: "#212530" },
  { id: "sage", label: "Sage", light: "#dbe5d0", dark: "#5f7a52" },
  { id: "rosewood", label: "Rosewood", light: "#ecd9d3", dark: "#7a4a42" },
  { id: "ivory", label: "Ivory & ink", light: "#f5f2ea", dark: "#2b2b2e" },
  { id: "desert", label: "Desert", light: "#e8d9b5", dark: "#9c6b3e" },
];

function paint(id: string): void {
  const theme = BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES.find((t) => t.id === DEFAULT_ID)!;
  document.documentElement.style.setProperty("--board-square-light", theme.light);
  document.documentElement.style.setProperty("--board-square-dark", theme.dark);
}

/** The visitor's own board choice, or "auto" when they never made one. */
export function getBoardChoice(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved || !BOARD_THEMES.some((t) => t.id === saved)) return "auto";
    if (localStorage.getItem(CHOSEN_KEY) || saved !== DEFAULT_ID) return saved;
  } catch {
    // ignore
  }
  return "auto";
}

/** A choice made in Customize ("auto" hands the board back to the account). */
export function applyBoardTheme(id: string): void {
  try {
    if (id === "auto") {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(CHOSEN_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, id);
      localStorage.setItem(CHOSEN_KEY, "1");
    }
  } catch {
    // ignore -- best-effort only
  }
  loadSavedBoardTheme();
}

/** Paints the board the visitor should see now (their choice, else the
 * account's) and returns the choice, for the Customize picker. */
export function loadSavedBoardTheme(): string {
  const choice = getBoardChoice();
  paint(choice === "auto" ? AUTO_LOOK[lookSite()].board : choice);
  return choice;
}
