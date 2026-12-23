// Chegga Web — interactive play board (drag-and-drop + click-to-move)
//
// A self-contained board widget: owns its own chess.js game state and
// DOM, exposes callbacks for "the player just made a legal move" and
// renders itself on every state change. Supports both chess.com-style
// drag-and-drop (grab a piece, it follows the cursor, drop on a
// highlighted legal square, illegal drops snap back) and the original
// click-to-select-then-click-to-move flow -- built on the Pointer Events
// API so the exact same code handles mouse and touch, rather than two
// separate implementations. Visual language matches openingBoard.ts
// (same square colors, same Unicode piece glyphs) so this reads as part
// of the same product, not a bolted-on widget.
//
// Also carries: a live-analysis overlay (best-move arrow + square-control
// heatmap, both purely presentational -- the actual eval numbers live in
// analysisPanel.ts, which drives this board's `showArrow`/`setHeatmapMode`
// rather than this file knowing anything about the engine), and a
// swappable color theme via CSS custom properties so every PlayBoard
// instance on the page reskins together.

import { Chess, type Square } from "chess.js";
import { playPieceHtml, pieceImgUrl, PIECE_GLYPH } from "./pieceSet";
import { effectsEnabled } from "./juice";
import { numberScale, placeLabel, splitTrail, squeezeTo, stopShort, trailFadeStops, type Box } from "./trailGeometry";
import { GRADE_EDGE, MOVE_QUALITY_TITLES } from "./classificationColors";

const SELECTED_COLOR = "#3a4a2e";
const LAST_MOVE_COLOR = "rgba(227, 168, 87, 0.18)";
const CHECK_COLOR = "rgba(242, 85, 90, 0.35)";
const DRAG_HOVER_COLOR = "rgba(227, 168, 87, 0.30)";
const DRAG_START_PX = 4; // movement threshold before a pointerdown counts as a drag, not a tap
const DEFAULT_ARROW_COLOR = "rgba(227,168,87,0.9)";

const PIECE_NAMES: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

// The move heatmap: one arrow per candidate move. Lower tiers are drawn first
// so the strongest read on top where paths cross, and pointing at (or
// selecting) a piece lifts its own arrows above everything else. Width and
// opacity step with quality, and each arrow carries its quality symbol, so the
// ranking holds without color (colorblind palette). Sizes are board units
// (the board is 100 wide, a square 12.5).
const TRAIL_TIER_ORDER: Record<string, number> = {
  blunder: 0, mistake: 1, inaccuracy: 2, good: 3, excellent: 4, best: 5, brilliant: 6,
};
const TRAIL_WIDTH = 1.2;
const BEST_TRAIL_WIDTH = 1.7; // the one to look at first
const TRAIL_OPACITY: Record<string, number> = {
  blunder: 0.55, mistake: 0.55, inaccuracy: 0.55, good: 0.45, excellent: 0.45, best: 0.5, brilliant: 1,
};

const SHADED = new Set(["brilliant", "best", "excellent", "good"]); // the grades worth a number at rest

/** One arrow on the board. `color` is any CSS color. */
export interface BoardArrow {
  from: Square;
  to: Square;
  color?: string;
  width?: number; // stroke width in pixels
}

/** A translucent color wash on one square -- the candidate-move heatmap.
 * `opacity` is 0-1; `color` is any CSS color. `tier`, when it's
 * "brilliant", gets an extra persistent shimmer + a one-time confetti
 * burst on reveal (see render()) -- optional
 * because not every caller (the tutorial's own hand-built preview tints)
 * has a real tier to give it. */
export interface SquareTint {
  square: Square;
  color: string;
  opacity: number;
  tier?: string;
}

/** "Where the piece should go," not just the tinted destination: a
 * pulsing path drawn from a candidate's origin square to its
 * destination. One per shaded candidate -- see setCandidateTrails(). */
export interface CandidateTrail {
  from: Square;
  to: Square;
  color: string;
  tier: string;
  /** Shown beside the arrow while its piece is in focus, e.g. "Nf3 +0.4". */
  label?: string;
  played?: boolean; // the move actually made in the game
  preview?: boolean; // a move tapped in the candidate list
  gap?: string; // pawns given up, shown on an empty destination square
  quiet?: boolean; // drawn only while its piece or its square is touched
}

export type GameStatus =
  | { over: false; inCheck: boolean }
  | { over: true; result: "checkmate"; winner: "white" | "black" }
  | { over: true; result: "stalemate" | "draw" };

export type HeatmapMode = "off" | "control";

interface DragState {
  fromSquare: Square;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  ghostEl: HTMLElement | null;
  hoveredSquareEl: HTMLElement | null;
}

export class PlayBoard {
  private chess = new Chess();
  private startFen = new Chess().fen();
  private container: HTMLElement;
  private orientation: "white" | "black" = "white";
  private selected: Square | null = null;
  private lastMove: { from: Square; to: Square } | null = null;
  private locked = false; // true while it's not the human's turn to move
  private onPlayerMove: (uci: string, san: string) => void;
  private pendingPromotion: { from: Square; to: Square } | null = null;
  private drag: DragState | null = null;
  private arrows: BoardArrow[] = [];
  private candidateTints = new Map<Square, SquareTint>();
  // The heatmap "turning on": the next render fades the tints in one after
  // another (in the order given), and the arrows in. One render only -- a
  // later re-render (a tap on a square) must not replay it.
  private tintOrder = new Map<Square, number>();
  private animateTintsOnce = false;
  private animateArrowsOnce = false;
  private candidateTrails: CandidateTrail[] = [];
  private animateTrailsOnce = false;
  private drawnNumberScale = 1; // the number size the trails were last drawn at
  // Each board draws its own SVG arrowheads; the marker ids must not
  // collide between the several boards on one page.
  private static nextUid = 0;
  private readonly uid = PlayBoard.nextUid++;
  private heatmapMode: HeatmapMode = "off";
  private qualityFlash: {
    square: Square;
    color: string;
    label?: string;
    glyph?: string;
    tier?: string;
    hold?: boolean;
  } | null = null;
  private moveFlowTrail: { from: Square; to: Square; color: string; tier: string } | null = null;
  private qualityFlashTimeout: number | null = null;
  // Browsers fire a synthetic `click` right after `pointerup` even when
  // the pointerdown->pointerup pair was a real drag, not a tap -- this
  // suppresses that one click so a completed drag doesn't also run the
  // tap-to-move logic a second time on whatever square is now under the
  // cursor.
  private suppressNextClick = false;

  private focusedSquare: Square | null = null;
  private isKeyboardActive = false;

  private handlePointerDown = (e: PointerEvent) => this.onPointerDown(e);
  private handlePointerMove = (e: PointerEvent) => this.onPointerMove(e);
  private handlePointerUp = (e: PointerEvent) => this.onPointerUp(e);
  private handleContainerClick = (e: MouseEvent) => this.onContainerClick(e);
  private handleKeyDown = (e: KeyboardEvent) => this.onKeyDown(e);
  private handleFocusIn = (e: FocusEvent) => this.onFocusIn(e);
  private handleFocusOut = (e: FocusEvent) => this.onFocusOut(e);
  private heatHover: Square | null = null; // the square under the pointer or keyboard focus
  private handleHeatOver = (e: Event) => {
    const square = (e.target as HTMLElement).closest<HTMLElement>("[data-square]")?.dataset.square as Square | undefined;
    if (square && square !== this.heatHover) {
      this.heatHover = square;
      this.applyHeatFocus();
    }
  };
  private handleHeatLeave = () => {
    this.heatHover = null;
    this.applyHeatFocus();
  };

  /** A tap (or Enter) on a square of a locked board: the review uses it to
   * show the move landing there. */
  onSquareTap: ((square: Square) => void) | null = null;

  constructor(container: HTMLElement, onPlayerMove: (uci: string, san: string) => void) {
    this.container = container;
    this.onPlayerMove = onPlayerMove;
    this.container.addEventListener("pointerdown", this.handlePointerDown);
    // Promotion-picker buttons and the "tap, no drag" path are plain
    // clicks -- pointerdown/up already handle drags, this catches taps.
    this.container.addEventListener("click", this.handleContainerClick);
    this.container.addEventListener("keydown", this.handleKeyDown);
    this.container.addEventListener("focusin", this.handleFocusIn);
    this.container.addEventListener("focusout", this.handleFocusOut);
    this.container.addEventListener("pointerover", this.handleHeatOver);
    this.container.addEventListener("pointerleave", this.handleHeatLeave);
    this.container.addEventListener("focusin", this.handleHeatOver);
    // The heat map's numbers are sized for the board's width on screen.
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => {
        if (this.candidateTrails.length && numberScale(this.boardPx()) !== this.drawnNumberScale) this.render();
      }).observe(this.container);
    }
    this.render();
  }

  /** `fen` defaults to the standard start. Locked state is derived from
   * comparing the position's actual side-to-move against `orientation` —
   * not a hardcoded "if Black, wait for White" assumption — so this works
   * equally for a normal game, a puzzle position, an endgame drill, or a
   * "recover from here" position where the human might not be the side
   * who moves first. */
  reset(orientation: "white" | "black", fen?: string): void {
    this.chess = fen ? new Chess(fen) : new Chess();
    this.startFen = this.chess.fen();
    this.orientation = orientation;
    this.selected = null;
    this.lastMove = null;
    this.pendingPromotion = null;
    this.drag = null;
    this.focusedSquare = orientation === "white" ? "e2" : "e7";
    this.isKeyboardActive = false;
    this.clearAnnotations();
    this.clearQualityFlash();
    const sideToMove = this.chess.turn() === "w" ? "white" : "black";
    this.locked = sideToMove !== orientation;
    this.render();
  }

  /** Like `reset`, but from a full PGN rather than just a FEN — preserves
   * move history (`getSanHistory`/`getPgn` reflect every move, not just
   * the position resumed into), for resuming a saved in-progress game. */
  loadFromPgn(orientation: "white" | "black", pgn: string): void {
    this.chess = new Chess();
    this.chess.loadPgn(pgn);
    this.startFen = this.chess.getHeaders().FEN ?? new Chess().fen();
    this.orientation = orientation;
    this.selected = null;
    this.pendingPromotion = null;
    this.drag = null;
    this.clearAnnotations();
    this.clearQualityFlash();
    const history = this.chess.history({ verbose: true });
    const last = history[history.length - 1];
    this.lastMove = last ? { from: last.from, to: last.to } : null;
    this.focusedSquare = last ? last.to : (orientation === "white" ? "e2" : "e7");
    this.isKeyboardActive = false;
    const sideToMove = this.chess.turn() === "w" ? "white" : "black";
    this.locked = sideToMove !== orientation;
    this.render();
  }

  /** Display-only: put an arbitrary position on the board, with the move
   * that produced it highlighted. Used by the game review, which steps
   * through a finished game — so the board locks (a review is for looking,
   * not moving) and this deliberately does NOT touch `startFen`, since the
   * reviewed game's own start hasn't changed. The reviewed game's move
   * history is not recoverable from here afterwards; a caller that needs
   * it back reloads the PGN (loadFromPgn). */
  showPosition(fen: string, lastMove?: { from: Square; to: Square }): void {
    this.chess = new Chess(fen);
    this.selected = null;
    this.pendingPromotion = null;
    this.drag = null;
    this.clearAnnotations();
    this.clearQualityFlash();
    this.lastMove = lastMove ?? null;
    this.focusedSquare = lastMove ? lastMove.to : (this.focusedSquare ?? (this.orientation === "white" ? "e2" : "e7"));
    this.locked = true;
    this.render();
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    this.render();
  }

  /** Re-render in place (e.g. after the piece set changed) without
   * touching game state. */
  redraw(): void {
    this.render();
  }

  getFen(): string {
    return this.chess.fen();
  }

  getStartFen(): string {
    return this.startFen;
  }

  getSanHistory(): string[] {
    return this.chess.history();
  }

  getPgn(): string {
    return this.chess.pgn();
  }

  /** Applies a move already decided elsewhere (the bot's move) to the
   * board and re-renders. */
  applyMove(uci: string): void {
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci.slice(4) || undefined;
    const move = this.chess.move({ from, to, promotion });
    this.lastMove = { from, to };
    this.render();
    if (move) {
      this.announceMove(move);
    }
  }

  /** Undoes the last `count` half-moves (default 2: the human's move and
   * the bot's reply, so it's the human's turn again after an undo). A
   * count larger than the actual history just undoes everything
   * available. Returns how many half-moves were actually undone. */
  undoMoves(count = 2): number {
    let undone = 0;
    for (let i = 0; i < count; i++) {
      const move = this.chess.undo();
      if (!move) break;
      undone++;
    }
    this.selected = null;
    this.pendingPromotion = null;
    this.clearAnnotations();
    this.clearQualityFlash();
    const history = this.chess.history({ verbose: true });
    const last = history[history.length - 1];
    this.lastMove = last ? { from: last.from, to: last.to } : null;
    this.render();
    return undone;
  }

  getStatus(): GameStatus {
    if (this.chess.isCheckmate()) {
      // The side to move is the one who got mated.
      const winner = this.chess.turn() === "w" ? "black" : "white";
      return { over: true, result: "checkmate", winner };
    }
    if (this.chess.isStalemate()) return { over: true, result: "stalemate" };
    if (this.chess.isDraw()) return { over: true, result: "draw" };
    return { over: false, inCheck: this.chess.inCheck() };
  }

  // --- Live-analysis presentation hooks (driven externally by analysisPanel.ts) ---

  /** Draws (or clears, with undefined) a best-move arrow. Purely visual —
   * this board doesn't know or care that it came from an engine line. */
  showArrow(from?: Square, to?: Square): void {
    this.arrows = from && to ? [{ from, to }] : [];
    this.render();
  }

  /** Draws several arrows at once, each in its own color (the review's
   * best-move / played-move / preview arrows). An empty list clears them. */
  showArrows(arrows: BoardArrow[], opts: { animate?: boolean } = {}): void {
    this.arrows = arrows;
    this.animateArrowsOnce = !!opts.animate;
    this.render();
  }

  /** Washes squares with a color at a given strength -- the candidate-move
   * heatmap. Replaces any earlier set; an empty list clears it. Purely
   * presentational, like showArrow(). */
  setCandidateTints(tints: SquareTint[], opts: { animate?: boolean } = {}): void {
    this.candidateTints = new Map(tints.map((t) => [t.square, t]));
    this.tintOrder = new Map(tints.map((t, i) => [t.square, i]));
    this.animateTintsOnce = !!opts.animate;
    this.render();
  }

  /** "Where the piece should go" -- a pulsing path per shaded candidate,
   * from its origin square to its destination, distinct from the tinted
   * destination squares and from the three call-out arrows
   * (best/played/preview). Replaces any earlier set; an empty list
   * clears it. */
  setCandidateTrails(trails: CandidateTrail[], opts: { animate?: boolean } = {}): void {
    this.candidateTrails = trails;
    this.animateTrailsOnce = !!opts.animate;
    this.render();
  }

  private clearAnnotations(): void {
    this.arrows = [];
    this.candidateTints.clear();
    this.candidateTrails = [];
  }

  setHeatmapMode(mode: HeatmapMode): void {
    this.heatmapMode = mode;
    this.render();
  }

  /** Briefly highlights `square` (the destination of a move just played)
   * with a move-quality color, e.g. from classificationColors.ts's
   * getClassColor() — this board doesn't know or care what the color
   * means, same as showArrow() not knowing about engine lines. `label`
   * (e.g. "Best!") is shown for tiers worth calling out; omit it for a
   * plain color pulse. `opts.glyph` renders a pixelated annotation glyph
   * (e.g. "!!", "!", "✦", "✓", "?!", "?", "??"). `opts.from` renders
   * a flowing dashed trail from origin square to destination.
   *
   * `ms = 0` holds the marker until the next call instead of fading it —
   * what the game review needs, where the marker is the answer to "how
   * good was this move?" for as long as the viewer sits on it. A held
   * marker is static, so it ignores the effects-off preference: that
   * setting turns off animation and celebration, not information. */
  showMoveQuality(
    square: Square,
    color: string,
    label?: string,
    ms = 1100,
    opts?: { glyph?: string; tier?: string; from?: Square },
  ): void {
    this.clearQualityFlash();
    const hold = ms <= 0;
    if (!hold && !effectsEnabled()) return;
    const glyph = opts?.glyph;
    const tier = opts?.tier;
    this.qualityFlash = { square, color, label, glyph, tier, hold };
    if (opts?.from) {
      this.moveFlowTrail = { from: opts.from, to: square, color, tier: tier ?? "good" };
    } else {
      this.moveFlowTrail = null;
    }
    this.render();
    if (hold) return;
    this.qualityFlashTimeout = window.setTimeout(() => {
      this.qualityFlash = null;
      this.moveFlowTrail = null;
      this.qualityFlashTimeout = null;
      this.render();
    }, ms);
  }

  private clearQualityFlash(): void {
    if (this.qualityFlashTimeout !== null) {
      window.clearTimeout(this.qualityFlashTimeout);
      this.qualityFlashTimeout = null;
    }
    this.qualityFlash = null;
    this.moveFlowTrail = null;
  }

  // --- External input sources (the 3D board's raycasted clicks have no
  // DOM squares of their own to click, so they drive this board's own
  // click-to-move state machine through these instead of duplicating
  // chess rules / selection / promotion logic a second time.) ---

  /** Exactly what a click/tap on this square would do: select it, move the
   * already-selected piece to it, or re-select. */
  tapSquare(square: Square): void {
    this.handleTap(square);
  }

  getSelected(): Square | null {
    return this.selected;
  }

  /** Legal destinations from the currently-selected square, or empty if nothing's selected. */
  getLegalTargets(): Square[] {
    if (!this.selected) return [];
    return this.chess.moves({ square: this.selected, verbose: true }).map((m) => m.to as Square);
  }

  isPromotionPending(): boolean {
    return this.pendingPromotion !== null;
  }

  /** Completes a pending promotion. `piece` is "q"|"r"|"b"|"n". */
  choosePromotion(piece: string): void {
    this.finishPromotion(piece);
  }

  // --- Drag-and-drop ---

  private squareFromPoint(x: number, y: number): Square | null {
    const el = document.elementFromPoint(x, y);
    const squareEl = el?.closest<HTMLElement>("[data-square]");
    return (squareEl?.dataset.square as Square | undefined) ?? null;
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.locked || this.pendingPromotion) return;
    const squareEl = (e.target as HTMLElement).closest<HTMLElement>("[data-square]");
    if (!squareEl) return;
    const square = squareEl.dataset.square as Square;

    this.isKeyboardActive = false;
    this.focusedSquare = square;

    const piece = this.chess.get(square);
    if (!piece || piece.color !== this.chess.turn()) return; // only the mover's own pieces are draggable

    this.drag = {
      fromSquare: square,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      ghostEl: null,
      hoveredSquareEl: null,
    };
    this.selected = square;
    this.render();

    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
  }

  private onPointerMove(e: PointerEvent): void {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_START_PX) return;
      drag.moved = true;
      drag.ghostEl = this.createGhost(drag.fromSquare);
    }

    if (drag.ghostEl) {
      drag.ghostEl.style.left = `${e.clientX}px`;
      drag.ghostEl.style.top = `${e.clientY}px`;
    }

    const hoverSquare = this.squareFromPoint(e.clientX, e.clientY);
    const legalTargets = this.chess.moves({ square: drag.fromSquare, verbose: true }).map((m) => m.to);
    if (drag.hoveredSquareEl) drag.hoveredSquareEl.style.outline = "";
    if (hoverSquare && legalTargets.includes(hoverSquare)) {
      const el = this.container.querySelector<HTMLElement>(`[data-square="${hoverSquare}"]`);
      if (el) {
        el.style.outline = `3px solid ${DRAG_HOVER_COLOR}`;
        el.style.outlineOffset = "-3px";
        drag.hoveredSquareEl = el;
      }
    } else {
      drag.hoveredSquareEl = null;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) return;

    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    if (drag.hoveredSquareEl) drag.hoveredSquareEl.style.outline = "";
    if (drag.ghostEl) drag.ghostEl.remove();

    this.drag = null;

    if (!drag.moved) {
      // No real drag happened -- let the click handler (fires right after
      // pointerup) treat this as a normal tap/select.
      return;
    }
    this.suppressNextClick = true;

    const dropSquare = this.squareFromPoint(e.clientX, e.clientY);
    if (!dropSquare || dropSquare === drag.fromSquare) {
      this.selected = null;
      this.render();
      return;
    }

    this.attemptMove(drag.fromSquare, dropSquare);
  }

  private createGhost(square: Square): HTMLElement {
    const piece = this.chess.get(square);
    const ghost = document.createElement("div");
    ghost.className = "play-drag-ghost";
    if (piece) {
      const url = pieceImgUrl(piece.color, piece.type);
      if (url) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = "";
        img.className = "piece-img-ghost";
        ghost.appendChild(img);
      } else {
        ghost.textContent = PIECE_GLYPH[piece.color + piece.type];
        ghost.classList.add(piece.color === "w" ? "play-piece-white" : "play-piece-black");
      }
    }
    document.body.appendChild(ghost);
    return ghost;
  }

  // --- Click-to-move (also the tap path when a drag doesn't happen) ---

  private onContainerClick(e: MouseEvent): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    if (this.pendingPromotion) {
      const promoTarget = (e.target as HTMLElement).closest<HTMLElement>("[data-promo]");
      if (promoTarget) this.finishPromotion(promoTarget.dataset.promo!);
      return;
    }
    const squareEl = (e.target as HTMLElement).closest<HTMLElement>("[data-square]");
    if (!squareEl) return;
    if (this.locked) {
      this.focusedSquare = squareEl.dataset.square as Square;
      this.onSquareTap?.(this.focusedSquare);
      return;
    }
    this.isKeyboardActive = false;
    this.focusedSquare = squareEl.dataset.square as Square;
    this.handleTap(squareEl.dataset.square as Square);
  }

  private handleTap(square: Square): void {
    if (this.selected) {
      if (square === this.selected) return; // re-tapping the already-selected piece does nothing
      const legalMoves = this.chess.moves({ square: this.selected, verbose: true });
      const move = legalMoves.find((m) => m.to === square);
      if (move) {
        this.attemptMove(this.selected, square);
        return;
      }
      // Tapping another own piece re-selects instead of deselecting silently.
      const piece = this.chess.get(square);
      if (piece && piece.color === this.chess.turn()) {
        this.selected = square;
        this.render();
        const color = piece.color === "w" ? "white" : "black";
        const name = PIECE_NAMES[piece.type] ?? piece.type;
        const moves = this.chess.moves({ square, verbose: true });
        const targets = moves.map((m) => m.to).join(", ");
        const announcement = moves.length > 0
          ? `Selected ${color} ${name} on ${square}. ${moves.length} candidate move${moves.length === 1 ? "" : "s"}: ${targets}. Press Tab or arrow keys to navigate.`
          : `Selected ${color} ${name} on ${square}. No legal moves available.`;
        this.liveAnnounce(announcement);
        return;
      }
      this.selected = null;
      this.render();
      this.liveAnnounce("Selection cleared.");
      return;
    }

    const piece = this.chess.get(square);
    if (piece && piece.color === this.chess.turn()) {
      this.selected = square;
      this.render();
      const color = piece.color === "w" ? "white" : "black";
      const name = PIECE_NAMES[piece.type] ?? piece.type;
      const moves = this.chess.moves({ square, verbose: true });
      const targets = moves.map((m) => m.to).join(", ");
      const announcement = moves.length > 0
        ? `Selected ${color} ${name} on ${square}. ${moves.length} candidate move${moves.length === 1 ? "" : "s"}: ${targets}. Press Tab or arrow keys to navigate.`
        : `Selected ${color} ${name} on ${square}. No legal moves available.`;
      this.liveAnnounce(announcement);
    }
  }

  // --- Shared move commitment (drag drop and tap both funnel through here) ---

  private attemptMove(from: Square, to: Square): void {
    const legalMoves = this.chess.moves({ square: from, verbose: true });
    const move = legalMoves.find((m) => m.to === to);
    if (!move) {
      // Illegal drop/tap target -- snap back rather than silently no-op,
      // so the piece visibly returns instead of just staying selected.
      this.selected = null;
      this.render();
      if (this.isKeyboardActive) {
        this.focusSquare(from);
      }
      return;
    }
    if (move.promotion) {
      this.pendingPromotion = { from, to };
      this.selected = null;
      this.render();
      return;
    }
    this.commitMove(from, to);
  }

  private finishPromotion(promotion: string): void {
    if (!this.pendingPromotion) return;
    const { from, to } = this.pendingPromotion;
    this.pendingPromotion = null;
    this.commitMove(from, to, promotion);
  }

  private commitMove(from: Square, to: Square, promotion?: string): void {
    const move = this.chess.move({ from, to, promotion });
    this.selected = null;
    this.lastMove = { from, to };
    this.focusedSquare = to;
    this.clearAnnotations(); // last position's arrows and tints don't apply to the new position
    this.render();
    if (this.isKeyboardActive) {
      this.focusSquare(to);
    }
    if (move) {
      this.announceMove(move);
    }
    this.onPlayerMove(from + to + (promotion ?? ""), move.san);
  }

  // --- Square-control heatmap (square-count of attackers per color) ---

  private controlTint(square: Square): string | null {
    const white = this.chess.attackers(square, "w").length;
    const black = this.chess.attackers(square, "b").length;
    if (white === black) return null;
    const net = white - black;
    const intensity = Math.min(1, Math.abs(net) / 3);
    // White control tints warm (matches the accent), Black control tints
    // cool -- opposite ends of a diverging scale around "contested."
    return net > 0
      ? `rgba(227, 168, 87, ${(0.12 + 0.28 * intensity).toFixed(2)})`
      : `rgba(91, 141, 239, ${(0.12 + 0.28 * intensity).toFixed(2)})`;
  }

  private render(): void {
    const files = "abcdefgh".split("");
    const ranks = [8, 7, 6, 5, 4, 3, 2, 1];
    const displayFiles = this.orientation === "white" ? files : [...files].reverse();
    const displayRanks = this.orientation === "white" ? ranks : [...ranks].reverse();

    if (!this.focusedSquare) {
      this.focusedSquare = this.orientation === "white" ? "e2" : "e7";
    }

    const legalTargets = this.selected
      ? new Set(this.chess.moves({ square: this.selected, verbose: true }).map((m) => m.to))
      : new Set<string>();

    const kingInCheckSquare = this.chess.inCheck() ? this.findKingSquare(this.chess.turn()) : null;
    const isDraggingFrom = this.drag?.moved ? this.drag.fromSquare : null;

    let rowsHtml = "";
    for (let rIdx = 0; rIdx < displayRanks.length; rIdx++) {
      const rank = displayRanks[rIdx];
      let squaresHtml = "";
      for (let fIdx = 0; fIdx < displayFiles.length; fIdx++) {
        const file = displayFiles[fIdx];
        const square = `${file}${rank}` as Square;
        const isLight = (files.indexOf(file) + rank) % 2 === 1;
        let bg = isLight ? "var(--board-square-light)" : "var(--board-square-dark)";
        const isSelected = this.selected === square;
        const isLastMove = !!(this.lastMove && (this.lastMove.from === square || this.lastMove.to === square));
        const isKingInCheck = kingInCheckSquare === square;

        if (isSelected) bg = SELECTED_COLOR;
        else if (isLastMove) bg = LAST_MOVE_COLOR;
        if (isKingInCheck) bg = CHECK_COLOR;

        const tint = this.heatmapMode === "control" ? this.controlTint(square) : null;
        const candidate = this.candidateTints.get(square);
        const isBrilliant = candidate?.tier === "brilliant";

        const piece = this.chess.get(square);
        const isLegal = legalTargets.has(square);
        const dot = isLegal ? `<span class="play-legal-dot"></span>` : "";
        const pieceHtml = piece ? playPieceHtml(piece.color, piece.type, { dim: square === isDraggingFrom }) : "";
        const quality = this.qualityFlash?.square === square ? this.qualityFlash : null;

        const squareLabel = this.getSquareAriaLabel(
          square,
          piece,
          isSelected,
          isLegal,
          isKingInCheck,
          candidate?.tier,
          isLastMove,
        );
        // The move-quality badge is visible text inside the square, so its
        // words belong in the square's name too (WCAG 2.5.3, label in name).
        const ariaLabel = quality?.label ? `${squareLabel}, ${quality.label}` : squareLabel;

        const isFocused = this.focusedSquare === square;
        const kbdClass = isFocused && this.isKeyboardActive ? " keyboard-focused" : "";

        squaresHtml += `
          <div class="play-square${kbdClass}"
               role="gridcell"
               data-square="${square}"
               data-row="${rank}"
               data-col="${file}"
               aria-rowindex="${rIdx + 1}"
               aria-colindex="${fIdx + 1}"
               aria-selected="${isSelected ? "true" : "false"}"
               aria-label="${ariaLabel}"
               tabindex="${isFocused ? 0 : -1}"
               style="background:${bg}">
            ${tint ? `<span class="play-heatmap-tint" style="background:${tint}"></span>` : ""}
            ${candidate ? `<span class="play-heatmap-tint play-candidate-tint${isBrilliant ? " play-candidate-tint-brilliant" : ""}${this.animateTintsOnce ? " play-candidate-tint-in" : ""}" style="background:${candidate.color};opacity:${candidate.opacity};--tint-opacity:${candidate.opacity}${this.animateTintsOnce ? `;animation-delay:${Math.min((this.tintOrder.get(square) ?? 0) * 30, 90)}ms` : ""}"></span>` : ""}
            ${candidate ? `<span class="play-candidate-edge"></span>` : ""}
            ${pieceHtml}
            ${dot}
            ${quality ? `<span class="play-quality-ring${quality.hold ? " play-quality-hold" : ""}${quality.tier === "brilliant" ? " play-quality-ring-brilliant" : ""}" style="--quality-color:${quality.color}"></span>` : ""}
            ${quality ? `
              <div class="play-quality-pixel-badge${quality.hold ? " play-quality-hold" : ""}${quality.tier === "brilliant" ? " play-quality-badge-brilliant" : ""}" style="--quality-color:${quality.color}" role="status">
                ${quality.glyph ? `<span class="pixel-glyph">${quality.glyph}</span>` : ""}
                ${quality.label ? `<span class="pixel-label">${quality.label}</span>` : ""}
              </div>` : ""}
          </div>`;
      }
      rowsHtml += `<div role="row" class="play-row" style="display:contents">${squaresHtml}</div>`;
    }

    const promoOverlay = this.pendingPromotion
      ? `<div class="play-promo-overlay" role="dialog" aria-modal="true" aria-label="Pawn promotion">
          <div class="play-promo-picker" role="group" aria-label="Choose promotion piece">
            ${["q", "r", "b", "n"]
              .map(
                (p) =>
                  `<button type="button" data-promo="${p}" class="play-promo-btn" aria-label="Promote to ${PIECE_NAMES[p]}">${PIECE_GLYPH[this.chess.turn() + p]}</button>`,
              )
              .join("")}
          </div>
        </div>`
      : "";

    const trailSvg = this.candidateTrails.length ? this.renderTrails(displayFiles, displayRanks) : "";
    const moveFlowSvg = this.moveFlowTrail ? this.renderMoveFlow(displayFiles, displayRanks) : "";
    const arrowSvg = this.arrows.length ? this.renderArrows(displayFiles, displayRanks) : "";

    const hadFocus = typeof document !== "undefined" && document.activeElement && this.container.contains(document.activeElement);
    const wasSquareFocused = hadFocus && !!(document.activeElement as HTMLElement)?.dataset?.square;

    // Trails first, then active move flow, arrows after: the call-outs
    // stay the most prominent thing on the board wherever they overlap. They sit
    // inside the board, not its padded frame, so their units are exact squares.
    this.container.innerHTML = `<div class="play-board" role="grid" aria-label="Chessboard" aria-rowcount="8" aria-colcount="8">${rowsHtml}${trailSvg}${moveFlowSvg}${arrowSvg}</div>${promoOverlay}<div class="play-board-live sr-only" aria-live="polite" aria-atomic="true"></div>`;

    if (this.pendingPromotion) {
      const firstPromo = this.container.querySelector<HTMLButtonElement>(".play-promo-btn");
      if (firstPromo) {
        setTimeout(() => firstPromo.focus(), 0);
      }
    } else if (wasSquareFocused || (hadFocus && this.isKeyboardActive)) {
      if (this.focusedSquare) {
        this.focusSquare(this.focusedSquare);
      }
    }

    this.applyHeatFocus(); // a re-render must not drop the lifted piece
    this.animateTintsOnce = false;
    this.animateArrowsOnce = false;
    this.animateTrailsOnce = false;
  }

  private announceMove(move: { color: string; san: string }): void {
    const side = move.color === "w" ? "White" : "Black";
    let text = `${side} played ${move.san}`;
    if (this.chess.isCheckmate()) {
      const winner = this.chess.turn() === "w" ? "Black" : "White";
      text += `, checkmate, ${winner} wins`;
    } else if (this.chess.inCheck()) {
      text += ", check";
    }
    this.liveAnnounce(text);
  }

  private liveAnnounce(text: string): void {
    const liveEl = this.container.querySelector<HTMLElement>(".play-board-live");
    if (liveEl) {
      liveEl.textContent = "";
      setTimeout(() => {
        liveEl.textContent = text;
      }, 50);
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.pendingPromotion) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        const from = this.pendingPromotion.from;
        this.pendingPromotion = null;
        this.render();
        this.focusSquare(from);
        return;
      }
      const promoButtons = Array.from(this.container.querySelectorAll<HTMLButtonElement>(".play-promo-btn"));
      if (!promoButtons.length) return;
      const currentIndex = promoButtons.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        const next = (currentIndex + 1) % promoButtons.length;
        promoButtons[next]?.focus();
        return;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const prev = (currentIndex - 1 + promoButtons.length) % promoButtons.length;
        promoButtons[prev]?.focus();
        return;
      }
      return;
    }

    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-square]");
    if (!target) return;
    const currentSquare = (target.dataset.square as Square) || this.focusedSquare;
    if (!currentSquare) return;

    const files = "abcdefgh".split("");
    const curFile = currentSquare[0];
    const curRank = parseInt(currentSquare[1], 10);
    const fileIdx = files.indexOf(curFile);
    const isWhite = this.orientation === "white";

    let nextSquare: Square | null = null;

    const activeCandidates = this.getActiveCandidateSquares();
    if (activeCandidates.length > 0) {
      const isNext =
        (e.key === "Tab" && !e.shiftKey) ||
        (e.altKey && (e.key === "ArrowRight" || e.key === "ArrowDown")) ||
        e.key === "]" ||
        (e.key === "c" && !e.ctrlKey && !e.metaKey && !e.shiftKey);
      const isPrev =
        (e.key === "Tab" && e.shiftKey) ||
        (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowUp")) ||
        e.key === "[" ||
        (e.key === "C" && !e.ctrlKey && !e.metaKey);

      if (isNext) {
        e.preventDefault();
        e.stopPropagation();
        this.cycleCandidateMoves("next");
        return;
      }
      if (isPrev) {
        e.preventDefault();
        e.stopPropagation();
        this.cycleCandidateMoves("prev");
        return;
      }
    }

    switch (e.key) {
      case "ArrowUp": {
        e.preventDefault();
        e.stopPropagation();
        const nextRank = isWhite ? curRank + 1 : curRank - 1;
        if (nextRank >= 1 && nextRank <= 8) {
          nextSquare = `${curFile}${nextRank}` as Square;
        }
        break;
      }
      case "ArrowDown": {
        e.preventDefault();
        e.stopPropagation();
        const nextRank = isWhite ? curRank - 1 : curRank + 1;
        if (nextRank >= 1 && nextRank <= 8) {
          nextSquare = `${curFile}${nextRank}` as Square;
        }
        break;
      }
      case "ArrowLeft": {
        e.preventDefault();
        e.stopPropagation();
        const nextFileIdx = isWhite ? fileIdx - 1 : fileIdx + 1;
        if (nextFileIdx >= 0 && nextFileIdx < 8) {
          nextSquare = `${files[nextFileIdx]}${curRank}` as Square;
        }
        break;
      }
      case "ArrowRight": {
        e.preventDefault();
        e.stopPropagation();
        const nextFileIdx = isWhite ? fileIdx + 1 : fileIdx - 1;
        if (nextFileIdx >= 0 && nextFileIdx < 8) {
          nextSquare = `${files[nextFileIdx]}${curRank}` as Square;
        }
        break;
      }
      case "Home": {
        e.preventDefault();
        e.stopPropagation();
        const firstFile = isWhite ? "a" : "h";
        nextSquare = `${firstFile}${curRank}` as Square;
        break;
      }
      case "End": {
        e.preventDefault();
        e.stopPropagation();
        const lastFile = isWhite ? "h" : "a";
        nextSquare = `${lastFile}${curRank}` as Square;
        break;
      }
      case "PageUp": {
        e.preventDefault();
        e.stopPropagation();
        const topRank = isWhite ? 8 : 1;
        const leftFile = isWhite ? "a" : "h";
        nextSquare = `${leftFile}${topRank}` as Square;
        break;
      }
      case "PageDown": {
        e.preventDefault();
        e.stopPropagation();
        const bottomRank = isWhite ? 1 : 8;
        const rightFile = isWhite ? "h" : "a";
        nextSquare = `${rightFile}${bottomRank}` as Square;
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        e.stopPropagation();
        this.isKeyboardActive = true;
        if (this.locked) {
          this.focusedSquare = currentSquare;
          this.onSquareTap?.(currentSquare);
          return;
        }
        this.handleTap(currentSquare);
        if (this.focusedSquare) {
          this.focusSquare(this.focusedSquare);
        }
        return;
      }
      case "Escape": {
        if (this.selected) {
          e.preventDefault();
          e.stopPropagation();
          const prevSelected = this.selected;
          this.selected = null;
          this.render();
          this.liveAnnounce("Move selection cleared.");
          this.focusSquare(this.focusedSquare ?? prevSelected);
          return;
        }
        break;
      }
    }

    if (nextSquare && nextSquare !== currentSquare) {
      this.isKeyboardActive = true;
      this.moveFocusTo(nextSquare);
    }
  }

  private moveFocusTo(square: Square): void {
    this.focusedSquare = square;
    const oldFocused = this.container.querySelector<HTMLElement>('.play-square[tabindex="0"]');
    if (oldFocused) {
      oldFocused.tabIndex = -1;
      oldFocused.classList.remove("keyboard-focused");
    }
    const newSquareEl = this.container.querySelector<HTMLElement>(`[data-square="${square}"]`);
    if (newSquareEl) {
      newSquareEl.tabIndex = 0;
      newSquareEl.classList.add("keyboard-focused");
      newSquareEl.focus();
    }
  }

  private focusSquare(square: Square): void {
    const el = this.container.querySelector<HTMLElement>(`[data-square="${square}"]`);
    if (el) {
      el.tabIndex = 0;
      if (this.isKeyboardActive) el.classList.add("keyboard-focused");
      el.focus();
    }
  }

  private onFocusIn(e: FocusEvent): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-square]");
    if (target) {
      const square = target.dataset.square as Square;
      if (square) {
        this.focusedSquare = square;
      }
    }
  }

  private onFocusOut(e: FocusEvent): void {
    if (!e.relatedTarget || !this.container.contains(e.relatedTarget as Node)) {
      this.isKeyboardActive = false;
      const focusedEl = this.container.querySelector<HTMLElement>(".play-square.keyboard-focused");
      if (focusedEl) {
        focusedEl.classList.remove("keyboard-focused");
      }
    }
  }

  /** Returns active candidate squares: legal moves if a piece is selected,
   * or shaded candidate squares if the candidate heatmap is on. */
  getActiveCandidateSquares(): Square[] {
    if (this.selected) {
      return this.chess.moves({ square: this.selected, verbose: true }).map((m) => m.to as Square);
    }
    if (this.candidateTints.size > 0) {
      return Array.from(this.candidateTints.keys());
    }
    return [];
  }

  /** Cycles keyboard focus through the currently available candidate moves.
   * If a piece is selected, cycles through its legal moves.
   * If candidate heatmap tints are displayed, cycles through the candidate destination squares.
   * Returns the newly focused Square, or null if no candidates are active. */
  cycleCandidateMoves(direction: "next" | "prev" = "next"): Square | null {
    const candidates = this.getActiveCandidateSquares();
    if (!candidates.length) return null;
    const curIdx = this.focusedSquare ? candidates.indexOf(this.focusedSquare) : -1;
    const nextIdx =
      direction === "next"
        ? (curIdx + 1) % candidates.length
        : (curIdx - 1 + candidates.length) % candidates.length;
    const nextSquare = candidates[nextIdx];
    this.isKeyboardActive = true;
    this.moveFocusTo(nextSquare);
    this.announceSquareFocus(nextSquare);
    return nextSquare;
  }

  private announceSquareFocus(square: Square): void {
    const piece = this.chess.get(square);
    const isSelected = this.selected === square;
    const legalTargets = this.selected
      ? new Set(this.chess.moves({ square: this.selected, verbose: true }).map((m) => m.to))
      : new Set<string>();
    const isLegal = legalTargets.has(square);
    const isKingInCheck = this.chess.inCheck() ? this.findKingSquare(this.chess.turn()) === square : false;
    const candidate = this.candidateTints.get(square);
    const isLastMove = !!(this.lastMove && (this.lastMove.from === square || this.lastMove.to === square));
    const label = this.getSquareAriaLabel(square, piece, isSelected, isLegal, isKingInCheck, candidate?.tier, isLastMove);
    this.liveAnnounce(label);
  }

  private getSquareAriaLabel(
    square: Square,
    piece: { color: "w" | "b"; type: string } | null | undefined,
    isSelected: boolean,
    isLegalTarget: boolean,
    isKingInCheck: boolean,
    candidateTier?: string,
    isLastMove?: boolean,
  ): string {
    let label = square;
    if (piece) {
      const color = piece.color === "w" ? "white" : "black";
      const name = PIECE_NAMES[piece.type] ?? piece.type;
      label += `: ${color} ${name}`;
    }

    if (isSelected) {
      label += ", selected";
    } else if (isLegalTarget) {
      label += piece ? ", capture" : ", legal move";
    }

    if (isKingInCheck) {
      label += ", check";
    }

    if (candidateTier) {
      label += `, ${candidateTier} move`;
    }

    if (isLastMove) {
      label += ", last move";
    }

    return label;
  }

  dispose(): void {
    this.container.removeEventListener("pointerdown", this.handlePointerDown);
    this.container.removeEventListener("click", this.handleContainerClick);
    this.container.removeEventListener("keydown", this.handleKeyDown);
    this.container.removeEventListener("focusin", this.handleFocusIn);
    this.container.removeEventListener("focusout", this.handleFocusOut);
    this.container.removeEventListener("pointerover", this.handleHeatOver);
    this.container.removeEventListener("pointerleave", this.handleHeatLeave);
    this.container.removeEventListener("focusin", this.handleHeatOver);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    if (this.qualityFlashTimeout) {
      clearTimeout(this.qualityFlashTimeout);
      this.qualityFlashTimeout = null;
    }
  }

  /** A glowing, flowing dashed ribbon between a move's origin and destination square. */
  private renderMoveFlow(displayFiles: string[], displayRanks: number[]): string {
    if (!this.moveFlowTrail) return "";
    const squarePx = 100 / 8;
    const center = (square: Square) => {
      const file = displayFiles.indexOf(square[0]);
      const rank = displayRanks.indexOf(parseInt(square[1], 10));
      return { x: file * squarePx + squarePx / 2, y: rank * squarePx + squarePx / 2 };
    };
    const from = center(this.moveFlowTrail.from);
    const to = center(this.moveFlowTrail.to);
    const color = this.moveFlowTrail.color;
    const tier = this.moveFlowTrail.tier;
    const isBrilliant = tier === "brilliant";
    return `
      <svg class="play-flow-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <filter id="flow-glow-${this.uid}" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="0" stdDeviation="0.8" flood-color="${color}" flood-opacity="0.8"/>
          </filter>
        </defs>
        <!-- Background soft glow -->
        <line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"
              stroke="${color}" stroke-width="${isBrilliant ? 4.5 : 3.8}" stroke-opacity="0.35"
              stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <!-- Flowing animated dashes -->
        <line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"
              class="play-flow-line${isBrilliant ? " play-flow-brilliant" : ""}"
              stroke="${color}" stroke-width="${isBrilliant ? 2.8 : 2.2}" stroke-opacity="0.95"
              stroke-linecap="round"
              filter="url(#flow-glow-${this.uid})"
              vector-effect="non-scaling-stroke"/>
        <!-- Origin pulsing dot -->
        <circle cx="${from.x}" cy="${from.y}" r="1.4" fill="${color}" opacity="0.8" class="play-flow-origin"/>
      </svg>`;
  }

  /** Width of the eight squares, without the frame around them. */
  private boardPx(): number {
    return this.container.querySelector?.<HTMLElement>(".play-board")?.clientWidth ?? this.container.clientWidth;
  }

  /** The move heatmap: an arrow per candidate from the piece to where it could
   * go, and a number in the middle of the square: what the move gives up. At
   * rest only the leading moves and the one played (dashed edge) show their
   * arrow; touching a piece or a square brings up the rest. */
  private renderTrails(displayFiles: string[], displayRanks: number[]): string {
    const squarePx = 100 / 8;
    const center = (square: Square) => {
      const file = displayFiles.indexOf(square[0]);
      const rank = displayRanks.indexOf(parseInt(square[1], 10));
      return { x: file * squarePx + squarePx / 2, y: rank * squarePx + squarePx / 2 };
    };
    const n = (v: number) => Math.round(v * 100) / 100;
    // Weakest first, so the strongest is drawn last. Reversed before the (stable)
    // sort: of several moves graded "best", the engine's first choice ends up last.
    const sorted = [...this.candidateTrails].reverse().sort(
      (a, b) => (TRAIL_TIER_ORDER[a.tier] ?? 0) - (TRAIL_TIER_ORDER[b.tier] ?? 0),
    );
    // The strongest move landing on each square (the last one set wins).
    const landing = new Map(sorted.map((t) => [t.to, t]));
    // A label may not cover a piece, nor another label from the same piece
    // (those are the ones shown together).
    const occupied: Box[] = this.chess
      .board()
      .flat()
      .filter((cell) => cell !== null)
      .map((cell) => {
        const c = center(cell.square);
        return { x: c.x - 5, y: c.y - 5, w: 10, h: 10 };
      });
    const placed = new Map<Square, Box[]>();
    const gradients: string[] = [];
    const numbers: string[] = [];
    const scale = numberScale(this.boardPx());
    this.drawnNumberScale = scale;
    const moves = sorted.map((t, i) => {
      const from = center(t.from);
      const to = center(t.to);
      const top = i === sorted.length - 1 && (t.tier === "best" || t.tier === "brilliant");
      const width = top ? BEST_TRAIL_WIDTH : TRAIL_WIDTH;
      const opacity = top ? 1 : (TRAIL_OPACITY[t.tier] ?? 0.55);
      const occupiedSquare = !!this.chess.get(t.to);
      // Subdivide the exact curve so the arrowhead aligns with the shaft's tangent
      // and never bows off the board edge on either orientation.
      const head = width * 1.5 + 1.6;
      const { shaft, base, tip, dx, dy } = splitTrail(from, t.gap || occupiedSquare ? stopShort(from, to) : to, head);
      const half = head * 0.62;
      const points = `${n(tip.x)},${n(tip.y)} ${n(base.x - dy * half)},${n(base.y + dx * half)} ${n(base.x + dy * half)},${n(base.y - dx * half)}`;
      const gradientId = `play-trail-fade-${this.uid}-${i}`;
      const stops = trailFadeStops()
        .map((s) => `<stop offset="${s.offset}" stop-color="${t.color}" stop-opacity="${s.opacity}"/>`)
        .join("");
      gradients.push(
        `<linearGradient id="${gradientId}" gradientUnits="userSpaceOnUse" x1="${n(from.x)}" y1="${n(from.y)}" x2="${n(base.x)}" y2="${n(base.y)}">${stops}</linearGradient>`,
      );
      const edgeId = `${gradientId}-edge`;
      const edgeStops = trailFadeStops()
        .map((s) => `<stop offset="${s.offset}" stop-color="${GRADE_EDGE}" stop-opacity="${s.opacity}"/>`)
        .join("");
      gradients.push(
        `<linearGradient id="${edgeId}" gradientUnits="userSpaceOnUse" x1="${n(from.x)}" y1="${n(from.y)}" x2="${n(base.x)}" y2="${n(base.y)}">${edgeStops}</linearGradient>`,
      );
      // One number to a square, the strongest move's, and none on top of a
      // piece. Drawn after all the moves, so no arrow can cover it.
      if (t.gap && !occupiedSquare && SHADED.has(t.tier) && landing.get(t.to) === t) {
        const fit = squeezeTo(t.gap, scale);
        numbers.push(
          `<text class="hm-gap" data-from="${t.from}" data-order="${i}" x="${n(to.x)}" y="${n(to.y)}"${fit ? ` textLength="${fit}" lengthAdjust="spacingAndGlyphs"` : ""}>${t.gap}</text>`,
        );
      }
      const text = [t.played ? "Played" : "", t.label ?? MOVE_QUALITY_TITLES[t.tier] ?? ""].filter(Boolean).join(" · ");
      const labelWidth = text.length * 1.45 + 2.4;
      const taken = placed.get(t.from) ?? [];
      const { x: labelX, y: labelY } = placeLabel(to, labelWidth, 4.4, [...occupied, ...taken]);
      placed.set(t.from, [...taken, { x: labelX - labelWidth / 2, y: labelY - 2.2, w: labelWidth, h: 4.4 }]);
      const classes = [
        "hm-move",
        `hm-${t.tier}`,
        top ? "hm-strong" : "",
        t.played ? "hm-played" : "",
        t.quiet ? "hm-quiet" : "",
        t.preview ? "hm-preview" : "",
      ].filter(Boolean).join(" ");
      return `
        <g class="${classes}" data-from="${t.from}" data-to="${t.to}" data-order="${i}" style="--hm:${t.color};--hm-o:${opacity};--hm-delay:-${(i % 6) * 0.17}s">
          ${t.played ? `<path class="hm-played-edge" d="${shaft}" stroke-width="${n(width + 1.8)}"/>` : ""}
          <path class="hm-casing" d="${shaft}" stroke="url(#${edgeId})" stroke-width="${n(width + 0.9)}"/>
          <path class="hm-body" d="${shaft}" stroke="url(#${gradientId})" stroke-width="${width}"/>
          <polygon class="hm-head" points="${points}"/>
          <g class="hm-label">
            <rect x="${n(labelX - labelWidth / 2)}" y="${n(labelY - 2.2)}" width="${n(labelWidth)}" height="4.4" rx="1.4"/>
            <text x="${n(labelX)}" y="${n(labelY)}">${text}</text>
          </g>
        </g>`;
    });
    return `
      <svg class="play-trail-layer${this.animateTrailsOnce ? " play-trail-layer-in" : ""}" style="--hm-number:${n(scale)}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>${gradients.join("")}</defs>
        ${moves.join("")}${numbers.join("")}
      </svg>`;
  }

  /** Shows one piece's arrows and hides the rest: the piece under the pointer
   * or keyboard focus, or the moves landing on that square, else the selected
   * piece, else the move tapped in the candidate list. */
  private applyHeatFocus(): void {
    const layer = this.container.querySelector?.<SVGSVGElement>(".play-trail-layer");
    if (!layer) return;
    const moves = [...layer.querySelectorAll<SVGGElement>("g.hm-move")].sort(
      (a, b) => Number(a.dataset.order) - Number(b.dataset.order),
    );
    const at = (key: "from" | "to", square: Square | null) => moves.filter((m) => square && m.dataset[key] === square);
    const lifted =
      [at("from", this.heatHover), at("to", this.heatHover), at("from", this.selected)].find((found) => found.length) ??
      moves.filter((m) => m.classList.contains("hm-preview"));
    layer.classList.toggle("hm-focusing", lifted.length > 0);
    // Re-appending in rank order restores the resting stack; the lifted moves
    // then go last, which is "on top" in SVG.
    for (const move of moves) {
      move.classList.toggle("hm-focus", lifted.includes(move));
      layer.appendChild(move);
    }
    for (const move of lifted) layer.appendChild(move);
    for (const gap of layer.querySelectorAll(".hm-gap")) layer.appendChild(gap); // numbers stay above every arrow
  }

  private renderArrows(displayFiles: string[], displayRanks: number[]): string {
    const squarePx = 100 / 8; // percent, so the overlay scales with the board regardless of actual pixel size
    const center = (square: Square) => {
      const file = displayFiles.indexOf(square[0]);
      const rank = displayRanks.indexOf(parseInt(square[1], 10));
      return { x: file * squarePx + squarePx / 2, y: rank * squarePx + squarePx / 2 };
    };
    const defs: string[] = [];
    const lines: string[] = [];
    this.arrows.forEach((arrow, i) => {
      const color = arrow.color ?? DEFAULT_ARROW_COLOR;
      const width = arrow.width ?? 1.4;
      // The line is a fixed pixel width (non-scaling-stroke) while the head is
      // in board units, so the head is sized directly rather than from the
      // stroke width. 4.5 is what the original 1.4px arrow's head worked out to.
      const head = width > 2 ? 5.4 : 4.5;
      const markerId = `play-arrowhead-${this.uid}-${i}`;
      const from = center(arrow.from);
      const to = center(arrow.to);
      defs.push(`
        <marker id="${markerId}" markerUnits="userSpaceOnUse" markerWidth="${head}" markerHeight="${head}" refX="${head / 2}" refY="${head / 2}" orient="auto">
          <path d="M0,0 L${head},${head / 2} L0,${head} Z" fill="${color}"/>
        </marker>`);
      lines.push(`
        <line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"
              stroke="${color}" stroke-width="${width}" stroke-linecap="round"
              marker-end="url(#${markerId})" vector-effect="non-scaling-stroke"/>`);
    });
    return `
      <svg class="play-arrow-layer${this.animateArrowsOnce ? " play-arrow-layer-in" : ""}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>${defs.join("")}</defs>${lines.join("")}
      </svg>`;
  }

  private findKingSquare(color: "w" | "b"): Square | null {
    for (const row of this.chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === "k" && cell.color === color) return cell.square;
      }
    }
    return null;
  }
}
