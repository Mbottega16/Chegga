# Chegga — rules & map (read this first)

A client-side-only Chess.com & Lichess game analyzer and tactical trainer. Stockfish runs in-browser via WebAssembly in a Web Worker, and all user games, evaluations, and spaced-repetition blunder puzzles live in the visitor's own IndexedDB (`chegga` DB) — zero backend, zero server compute cost.

**History:** [`HISTORY.md`](HISTORY.md), newest first — read it when a task touches past work.
**Business side:** the owner's my-brain vault, `projects/chegga/context.md`.
- **Repo:** PC `~/OneDrive/Desktop/Chegga`, Mac `projects/chegga/app` in the vault (GitHub `Mbottega16/Chegga`, **public**)
- **Active App Directory:** `web/` (Vite + TypeScript SPA, no UI framework runtime)
- **Live Site:** https://chegga-web.vercel.app (auto-deploys from `main` via `vercel.json`)

## What this is
- **What:** connect a Chess.com or Lichess username and review your games client-side —
  move classifications with real visual weight, candidate-move heatmaps, an evaluation
  curve, tactical explanations, plus training built on your own games (blunder puzzles
  with Leitner spaced repetition, a ~99k-puzzle CC0 Lichess library, play vs. bot).
- **The pitch (narrowed 2026-09-14):** **the single-game review moment, made more exciting,
  tactile and informative than Chess.com's or Lichess's game review.** The broader
  history/coaching tools live on their own screen, the **Studio Lab** (19 tools, launched
  2026-11-27).
- **For:** any Chess.com or Lichess player who wants a better look at their own games.
- **Platform:** a static web app on Vercel. Free; nothing leaves the visitor's device.
- **What "done" looks like:** a review screen that feels better than the big sites', proven
  on real phones and real large accounts.

## Settled decisions (don't re-argue)
- **Trainer/analyzer first, coach later.** Everything is concrete, computer-visible data. A
  Claude "coach" voice is deferred to a possible phase 2, gated on a real cost decision —
  `ANTHROPIC_API_KEY` stays unset.
- **Browser, not a desktop app:** WASM Stockfish in the visitor's own tab; no server engine.
- **API only, never scrape Chess.com** — serial requests, no bursts.
- **Centipawn-loss thresholds are this project's own tunable convention**, not an imported
  standard. Blunder "why" tags are a heuristic, not a full static-exchange evaluator.
- **The strength estimate is honest about being small-sample** — a Ridge regression frozen into
  a JS constant, labelled a rough estimate with its real cross-validation score shown.
- **Chess piece/board art is original or properly licensed and attributed** — never a copy of
  Chess.com's piece set or board skin.
- **Three automatic looks (owner, 2026-12-07)** tell the visitor's state apart: no account →
  Chegga's own pieces (`piece/chegga/`, drawn by `web/scripts/make-chegga-pieces.py`) on Harbor;
  Chess.com account → mpchess (GPLv3+) on Meadow green; Lichess account → Cburnett on Tan. A
  Customize choice always wins (`autoLook.ts`).
- **The Studio Lab is launched (owner, 2026-11-27):** the 15 cards once parked behind "Coming
  soon" are tools again, plus Tactical motifs, Blunder DNA, Time trouble and two cards that
  had no tile (Game patterns, Redeem a loss). No `data-coming-soon` gate remains. The lab shows
  one tool at a time at its own address (`#open=<card id>`); the review stays the front page.
- **The look (owner, 2026-11-27: "black and Plex"):** an analysis instrument. Neutral black
  chrome, one **ink** accent (Gold and Harbor blue are the alternatives in Customize), color only
  where it means something, **IBM Plex Sans + Mono** self-hosted. The system and its budgets:
  `web/DESIGN.md`; `npm run lint:design` enforces them.
- **Tests before every push** is wired via tracked `.githooks/pre-push` and `.git/hooks/pre-push` (`npm test` + `npm run build`). Escape hatch: `git push --no-verify` or `CHEGGA_SKIP_PRE_PUSH=1`.

## How it's built

Chegga was consolidated on 2026-08-28 so that `web/` is the entire product. On 2026-09-14 the product focus narrowed to making **single-game review** more visually exciting, tactile, and informative than Chess.com or Lichess; the broader history/coaching cards were parked, then launched again on 2026-11-27 as the Studio Lab's tools.

| File / Group | Responsibility |
|---|---|
| `DESIGN.md`, `polish.css`, `scripts/design-lint.mjs`, `scripts/shots.mjs` | The design system (tokens, type scale, rules), the polish pass's rules (loaded last), the lint that keeps the counts down, and before/after screenshots at 390 / 1366 / 1920 px. |
| `main.ts`, `heroArt.ts` | Broadcast Studio `1360px` split-stage shell, SVG hero tactical showcase (`heroArt.ts`), `⚙ Settings` popover drawer, and sticky mode dock. |
| `labTools.ts`, `labView.ts`, `lab.css` | The Studio Lab: the tool list (19 tools in four groups, one entry per card: name = the card's `<h2>`, what it needs), and one open tool at a time. `studioMenu.ts`'s `showViewFor()` sets the lab's `data-tool`; every route into a tool passes through it. Tiles are links (`#open=<card id>`), so Back closes a tool. |
| `tacticalMotifs.ts`, `blunderDnaProfile.ts`, `clockLeaks.ts` (+ `*View.ts`, `labFormat.ts`) | The three lab tools that read stored analysis: mistakes sorted by tactic (with Lichess themes to train each), where mistakes cluster (piece, phase, score, clock), and how the clock changes move quality (bands, time spent, games lost on time). Plain counting, no engine calls. |
| `playBoard.ts` | 2D interactive chessboard, drag/tap move input, keyboard arrow/ARIA navigation (`9297dc9`), candidate move heatmaps & move trails (`9f20294`), stepped reticles & NAG glyph badges (`7846a03`). |
| `board3d.ts` | Three.js 360° 3D board (`LatheGeometry` Staunton pieces, orbit/pinch zoom, full-screen overlay, shared CSS theme variables). |
| `engine.ts`, `engineAnalysis.ts` | Web Worker Stockfish UCI bridge (depth 14, MultiPV 3 candidate lines, lazy WASM initialization). |
| `gameReview.ts`, `gameReviewView.ts` | Turn-by-turn review timeline, broadcast classification banner, SVG evaluation curve with time-trouble heat bands & scrubbing (`8f5c65b`, `c98ab4a`), PGN + NAG export & shareable summary cards (`f6042de`). |
| `gamePicker.ts`, `gamePickerView.ts`, `miniBoardSvg.ts`, `opponentAvatars.ts` | Visual card picker with 8×8 SVG mini-board position previews (`miniBoardSvg.ts`), result/status badges, 5-pip Leitner mastery meters on Saved Positions, and instant demo dataset (`b540947`). The last-10 list shows each Chess.com opponent's profile picture (`opponentAvatars.ts`), initials otherwise. |
| `todayView.ts`, `profileView.ts`, `emptyStates.ts` | SVG circular daily training ring (`todayView.ts`), radial move-quality donut chart + 2×2 bento analytics (`profileView.ts`), and graphic SVG empty-state illustrations (`emptyStates.ts`). |
| `moveExplanation.ts`, `classificationColors.ts` | Rule-based tactical explanations (forks, pins, hanging pieces — no LLM API cost) and colorblind-safe move classification palette (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder). |
| `juice.ts`, `soundEffects.ts` | End-of-flow confetti (under 300 ms), achievement banner, and synthesized Web Audio clicks/chimes. |
| `siteSync.ts`, `syncService.ts`, `lichessClient.ts` | Incremental, rate-limited game fetchers for Chess.com Published-Data API and Lichess API. |
| `savedPuzzles.ts`, `puzzleTrainer.ts`, `db.ts` | IndexedDB persistence (`db.ts`, full JSON import/export), blunder-to-puzzle extraction, and Leitner 5-box spaced-repetition mastery (`c98ab4a`). |

The demo dataset is **generated, never hand-edited**: `web/scripts/generate-demo-data.mjs`
writes `web/public/demo-data.json` and refuses to write unless every growth card's data gate
still clears.

## Commands & Verification

Run from `web/` (or use root `npm test` / `npm run build` which proxy to `web/`):

```powershell
cd web
npm test               # Vitest unit suite (~490 tests) — MUST pass before any commit
npm run build          # TypeScript typecheck (tsc) + Vite production build
npm run test:smoke     # Playwright E2E smoke suite (review picker, tutorial, sync, mobile)
npm run lint:design    # design budgets (fonts, emoji, type scale, glows, raw colors) — in pre-push
npm run shots -- <url> <dir> [--webkit]   # headless screenshots of the main screens
npm run pre-push       # Full pre-push gate (npm test && npm run build) — runs automatically on git push
npm run dev            # Standard Vite dev server
npm run dev:vscode     # Safe preview server for VS Code Simple Browser (no HMR webview bug)
npm run dev:playtest   # Playtest build (port 5175), opens with the games in web/playtest/
```

**Playtest site** (`chegga-michael` on Vercel, manual deploy; `web/playtest/` is gitignored):
`node scripts/fetch-playtest-games.mjs <username>` (refreshes games), then
`npx vite build --mode playtest --outDir <tmp>/chegga-michael`, add a `vercel.json` there that sends
`X-Robots-Tag: noindex`, and run `vercel deploy --prod --yes` from that folder.

## Never Read / Noise Zones (Do Not Scan)

To prevent multi-megabyte data blobs and archived legacy apps from slowing down search or eating context tokens, **never read or grep inside**:
- `archive/` — pre-consolidation FastAPI backend + React frontend (archived 2026-08-28), including `archive/backend/data/chegga.db` (265 MB SQLite file).
- `web/public/curated-puzzles.json` — **16.2 MB tracked JSON file** (~99k Lichess CC0 puzzles). Never open or grep this file; inspect `web/src/themedPuzzles.ts` or `curate_puzzles_offline.py` for its schema.
- `web/public/stockfish*` — compiled WASM/JS Stockfish binaries.
- `web/node_modules/`, `web/dist/`, `web/videos/`, `web/playwright-report/`, `web/test-results/`.

## Rules & Gotchas

1. **VS Code Simple Browser HMR Trap:** Vite HMR causes "dead buttons" when previewing inside VS Code's Simple Browser webview. Always use `npm run dev:vscode` (static build + preview) for Simple Browser, or test in a real browser / Playwright.
2. **Zero Server / Zero LLM Spend:** Everything runs client-side. The Anthropic coaching service is mocked/parked by decision (`ANTHROPIC_API_KEY` unset). Move explanations must stay deterministic and rule-based in `moveExplanation.ts`.
3. **Privacy Pitch vs. Third-Party Widgets:** Chegga's core pitch is "nothing leaves your device." Featurebase and Tally feedback embeds live only in the optional feedback card. Opponent pictures are the one image the app loads from another site: Chess.com's own image server, sent with no referrer, looked up one at a time and cached for a week (`opponentAvatars.ts`). Lichess has no pictures.
4. **Design (web/DESIGN.md):** tokens only for color; sizes from `--fs-*`; no emoji as icons
   (SVG from `icons.ts`); no glows, gradients or cards inside cards; no font from another host.
   The lint fails the push when a budget is exceeded. Budgets only go down.
5. **Accessibility & Colorblind Safety:** Every move classification must pair color from `classificationColors.ts` with its distinct glyph badge (`!!`, `!`, `✦`, `✓`, `?!`, `?`, `??`, `✗`, and a drawn open-book SVG for Book, `BOOK_ICON_SVG`; no emoji), and board changes must preserve 64-square ARIA labels and keyboard navigation.
6. **Lazy-Load Heavy Assets:** Both Stockfish WASM and `curated-puzzles.json` (16.2 MB) must remain lazy-loaded on first use so initial page load stays ~76 KB gzipped.
7. **Three different heatmaps — don't conflate them:** the play-vs-bot **square control**
   heatmap (attacked squares), the **move-by-move heatmap** card (a cross-game view), and the
   review's **candidate-move** heatmap (MultiPV per position).
8. **WebKit is ~250x slower at IndexedDB writes** than Chromium (~16 ms per `put`), and
   batching does not help. A Safari user importing a big backup pays that per record.
9. **This repo is public:** keep private business notes in the owner's vault, not here.

## Session Handoff (Last Worked On · Current State · Next Up)

*Overwrite this at the end of every session; move the previous handoff into `HISTORY.md` first.*

- **Last Worked On (2026-12-09, Mac, Claude):** the heat map and palette task lists, on two side branches. Full entry: `HISTORY.md`.
  - `heatmap-build-2026-12-09` (head `b838437`): key, pawns given up, stacked marks, tap a square, grade edge, one-tab-stop move list, lint hex 78 → 27, new tests. Look-changing, so **not on `main`**.
  - `insights-accuracy-2026-12-09` (`b199686`): Insights' average accuracy is the mean of the review screen's scores.
- **Current State:** `main` is the 44 px tap-target commit `f495263` plus this docs commit, local and **not pushed** (a push deploys the live site; the two side branches start at `f495263`). Neither branch is merged or pushed. Vitest 522/522 (heat map branch), 488/488 (Insights branch); Playwright full run `main` 219 passed / 0 failed / 18 skipped, heat map branch 218 / 1 / 18, Insights branch 221 / 1 / 18 (the one failure is the WebKit `review-picker.spec.ts:89` flake, 24 of 24 passes alone). The accuracy bug (share card 62.4 vs review 86.1) was already fixed and live (`6d6593b`); `tests/unit/accuracyMatch.test.ts` fails if any surface goes back to the old formula.
  - Eight CSS variables are used but undefined (`--bad`, `--bg-surface`, `--blunder`, `--border-subtle`, `--pill-color`, `--text-muted`, `--text-normal`, `--text-strong`); listed in `tests/unit/cssVariables.test.ts` (heat map branch), not changed (defining them changes how those elements look).
  - `sw.js` closed-app sync is not proven on a real device. Do not merge `origin/polish-2026-11-29` (old palette). On a phone the achievement banner covers a list for 4 seconds (taps pass through).
  - The sandbox that ran this session cannot open a local port; browser tests need `sandbox.network.allowLocalBinding: true` or an unsandboxed run.
- **Next Up:**
  1. Owner: look at the heat map pictures (vault `assets/heatmap-review-2026-12-09/`), say what is unclear (task A0) and whether to merge `heatmap-build-2026-12-09`; merge `insights-accuracy-2026-12-09`; say whether to push `main`.
  2. Real-phone check, with the vault's `plans/chegga-phone-checklist-2026-11-29.md` (heat map tap, on-board numbers at 390 px).
  3. Owner: merge the accounts backend or not; push `launch/bio-ready-2026-12-02` from the PC as a side branch.
  4. `REQUIREMENTS.md` work, in the order `PLAN.md` sets (accounts and sync wait on the owner's decision).
