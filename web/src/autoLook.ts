// Chegga Web — which pieces and board a visitor sees when they have not
// chosen their own (owner, 2026-12-07). Three looks, so it is plain which
// state you are in:
//   - Chegga only (no account connected): Chegga's own pieces, Harbor board.
//   - A connected Chess.com account: bold mpchess pieces on a green board,
//     in the spirit of Chess.com's look without copying its art.
//   - A connected Lichess account: Lichess's own defaults, Cburnett on brown.
// A choice made in Customize always wins over all three.

export type LookSite = "none" | "chesscom" | "lichess";

export const AUTO_LOOK: Record<LookSite, { pieces: "chegga" | "mpchess" | "cburnett"; board: string; label: string }> = {
  none: { pieces: "chegga", board: "harbor", label: "Chegga" },
  chesscom: { pieces: "mpchess", board: "meadow", label: "Chess.com" },
  lichess: { pieces: "cburnett", board: "tan", label: "Lichess" },
};

/** The site of the account this visitor connected, or "none". Written only
 * when someone connects (siteSync.setLastSite), never by browsing. */
export function lookSite(): LookSite {
  try {
    const v = localStorage.getItem("chegga-web:last-site");
    return v === "chesscom" || v === "lichess" ? v : "none";
  } catch {
    return "none";
  }
}

export const LOOK_CHANGE_EVENT = "chegga:look-change";
