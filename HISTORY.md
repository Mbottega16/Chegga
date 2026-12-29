# Chegga — history

Every session's log, **newest first**. Read on demand, not at startup. The current
snapshot is the Session Handoff at the bottom of `CLAUDE.md`.

**Adding an entry:** at the end of a session, move the old handoff here as a new entry
at the top, then overwrite the handoff. One entry per session, 5–10 lines:

```
## YYYY-MM-DD — <what, in a few words>
*<machine: Mac | PC> · <agent: Claude | Antigravity> · commits `abc1234`*
- **Changed:** what is different now, for the user and in the code.
- **Why:** the ask or the problem, and any decision made (with its reason).
- **Verified:** what was run and what it said; what was NOT checked.
- **Left open:** anything unfinished or waiting on the owner.
```

This repo is public, so private planning notes stay in the owner's vault, not here.

---

## 2026-12-29 — A lesson engines do not give, client search, find-me links
*PC · Claude · branch `anti-slop-2026-12-29`, not merged*
- **Changed (dossier):** "Chances noticed" counts every time an opponent slipped by a pawn or more, and whether the player used it, split by the kind of best move (check, capture, move back, quiet move). It names a possible blind spot when one kind is missed clearly more often (`blindSpots.ts`).
- **Changed (lesson):** "Something or nothing?" mixes up to four missed chances with as many positions from the same games where nothing was there. The player says which is which. It scores chances seen and false alarms apart, keeps the results per player, and prints as a worksheet and an answer page.
- **Changed (clients):** a search box over the client list, and invite links (`invite.ts`). A coach's link asks a player to send theirs back; a player's link fills in the coach's add form. A link holds one public username and its site.
- **Why:** the owner, by voice: "a search function for specific clients", "a find me option for both students and coaches", and "proprietary coaching material that accounts for something Stockfish or other models don't yet do".
- **Checked against others (one web search each, not a full study):** Chess.com labels single misses, Aimchess's 360 trainer mixes in equal positions, and Maia models a rating group. None found that measures one player's rate and scores false alarms.
- **Real numbers:** 24 real rapid games gave 68 chances, 56 used; checks 6 of 9, captures 24 of 27.
- **Left open:** no public directory, because that needs a server. The sample games show no lesson, because their scores are invented. Nobody has yet shown that the lesson improves play. The phone test "the music bar fits the screen" fails about 1 time in 3 (the bar ends 8 px below the screen); it did so before this change too.

## 2026-12-29 — One question on the first screen, coaching as a mode
*PC · Claude · branch `anti-slop-2026-12-29`, not merged*
- **Changed (first screen):** it only asks for a Chess.com or Lichess account. The two goals, the example board, the coach links and the line under the heading are gone. "Free, with no password. Your games stay on this device." is now on the start-up screen, which a first visit keeps for 3.4 s so there is time to read it.
- **Changed (coaching):** a Coaching mode switch under the connected account (`coachMode.ts`). It adds a Clients entry to the menu. The coach adds players by username, opens one to see their games and dossier, and returns with "My account". The coach's own account stays the remembered one.
- **Changed (heat map):** Hidden, Squares, Compare, Traps, Deepen and Flag for dossier show only in Coaching mode.
- **Fixed on the way:** an account with no analyzed games showed the previous account's dossier; a background batch kept running after the account changed; `refreshProfile` could draw the account that had just been left.
- **Why:** the owner: "I don't like the two-panel structure... the coaching side of things can be more internal... switch to a coaching mode and be assigned clients."
- **Left open:** the client list is on the coach's device only. Being assigned a client by someone else needs accounts on a server. If a coach and a client played each other, that game is stored for whichever account loaded it first.

## 2026-12-29 — Plain-spoken pass: first screen, dossier, printing
*PC · Claude, after Antigravity · branch `anti-slop-2026-12-29`, not merged*
- **Before it (Antigravity, live on `main`):** coach heat map and Coach dossier (`b21a932`), no text on the heat map and a two-path first screen in place of the tutorial (`3d5b7ba`), warm palette and full-width reports (`6ece3a2`).
- **Changed (first screen):** one form beside a real missed mate from the sample games. The two paths are now a choice inside it, not two copies of the same form.
- **Changed (dossier):** plain headings, no skill codes, bigger boards, no example whose best move is the move played. Printing gave app menus, a blank first page and pale gray text; it now gives one page in black on white.
- **Changed (everywhere):** no uppercase labels (`lint:design` counts them, budget 0), shorter heat map hints, "Games" and "Saved positions" in place of "Previously Played Games" and "Saved Tactical Vault", the menu marks the open screen, no empty board above a report on a phone.
- **Why:** the owner: "you're not using anti ai slop skills find some and apply them". Rules from the Impeccable skill, installed in `.agent/` and not committed.
- **Tests:** the browser suite had not run since the coach work and failed on the removed tutorial, board numbers and tool count. Those tests now describe the current app; `onboarding.spec.ts` and `dossier.spec.ts` are new.
- **Left open:** in the sample data 138 of 239 moves name the played move as best even when it lost pawns (`generate-demo-data.mjs`); `tutorial*.ts` is unused code.

## 2026-12-20 — Calmer heat map, side panels, a ring for background analysis
*Mac · Claude · branch `heatmap-declutter-2026-12-20`, not merged*
- **Changed (heat map):** at rest at most three arrows (the best move of each leading piece, skipped if it would cross another numbered square) plus the move played; other good moves are a shaded square with a small number in its middle, and touching a piece or square shows its arrows (`quiet` in `candidateMoves.ts`). Arrows stop short of the number. The best move is drawn once: the tutorial and the 3D board used to lay a second arrow on it.
- **Changed (overlay position):** arrow layers now sit inside `.play-board`. On phones they were stretched over its 4 px frame, so every arrow and number was slightly off its square.
- **Changed (Games tab):** Review any game, Previously Played Games and Saved Tactical Vault are one row each and slide in from the right (`<dialog class="side-drawer">`, `studioMenu.ts`): over the page on a phone, over the side panel on a wide screen. Browser tests open them with `tests/e2e/drawers.ts`.
- **Changed (background analysis):** the text line and bar are gone; the header Sync button shows a ring and "3/24" at a fixed width. Only a failure still prints a line.
- **Why:** the owner, by voice, 2026-12-20: too much overlap, a doubled best arrow, numbers smaller or centred, home too busy, panels from the side and not dropping down, the analysis line moving and taking space.
- **Verified:** Vitest 584 passed, type check and `lint:design` clean, Playwright desktop + mobile + WebKit 379 passed / 50 skipped, 0 failed (2026-12-23).
- **Not checked:** a real iPhone.
- **Left open:** merge needs the owner's yes; HM-4, PAL-2, PAL-3, PAL-4.

## 2026-12-20 — Heat map fixes; play a game as music
*Mac · Claude · branches `heatmap-fixes-2026-12-20` (`dd3e07d`) and, on top of it, `game-as-music-2026-12-20` (`0ac9f4c`); merged into `main` the same day on the owner's yes*
- **Changed (heat map):** move numbers are drawn above every arrow; on a phone board they scale up to 10.1 px (were 7.2), laptop unchanged at 15.8 px; raw-colour budget 30 to 26.
- **Changed (music):** a button in the review's step bar plays the game as notes, with play, pause, stop, speed, volume and Save as MIDI. `gameMusic.ts` composes (pure), `musicPlayer.ts` synthesizes, `midiFile.ts` writes the file, `musicPanel.ts` is the bar. Shortcut M.
- **Why:** the owner's prompts 3A and 3B of 2026-12-20. Only the first mapping ("Orchestra") is built. No library was added: plain Web Audio is 4 kB gzipped, loaded on the first tap.
- **Verified:** Vitest 583/583 (17 new), build and `lint:design` clean, Playwright desktop + mobile 248 passed / 30 skipped, WebKit 119 passed / 20 skipped, 0 failed. New heat map tests failed on the old code first. MIDI opened in macOS's AVMIDIPlayer and in mido with the right note count and length; whole-game render peaks at 0.71 (no clipping).
- **Not checked:** how it sounds (only the owner can judge), a real iPhone, and offline in Safari (Playwright's WebKit cannot load a page offline).
- **Left open:** owner answers HM-3, HM-4, PAL-2, PAL-3, PAL-4.

## 2026-12-15 — Mobile game review on one screen
*Mac · Antigravity · commit `b86c8e5`*
- **Changed:** split phone review (board, sticky step controls and caption together), vertical scroll vs sideways scrub on the Eval Flow, `#try-panel` under the board, touch fixes; Tally form `aQqJVq` restored.
- **Verified:** Vitest 566/566, build and lint clean; Playwright desktop + mobile 233 passed, WebKit 112 passed, one flake in each passed alone.
- **Left open:** a look on a real iPhone; accounts and sync design.

## 2026-12-09 (follow-up) — Anti-slop audit, Dec 13 merges, and audit-fixes prep
*Mac · Claude / Gemini · commits up to `c3f75ad`*
- **Changed:** `insights-accuracy-2026-12-09` merged and pushed; Dec 13 merges (`anti-slop-2026-12-09`, `heatmap-build-2026-12-09`, `css-variables-banner-2026-12-09`, `player-program-2026-12-09`, and `audit-fixes-2026-12-13` off `c3f75ad`) completed.
- **Why:** Land the heatmap UI, fix undefined CSS variables/phone achievement banner, add player-program Trends/Today views, and resolve pre-launch audit issues.
- **Verified:** Vitest 488 -> 566 passing; Playwright & WebKit passing (`review-picker.spec.ts:89` documented flake); anti-slop audit score 72–78/100.
- **Left open:** Real-phone Safari check; Tally form fix by owner inside Tally account; Dec 14 polish tweaks.

## 2026-12-09 — Heat map built on a side branch; Insights accuracy; grade-colour and design-lint checks
*Mac · Claude · branches `heatmap-build-2026-12-09` (head `b838437`) and `insights-accuracy-2026-12-09` (`b199686`); nothing pushed or merged*
- **Changed (heat map branch):** the review's candidate-move heat map gets a key with each grade's glyph, the pawns each move gives up on every arrow and empty square ("best", "−0.4", "no mate", "−M3"), stacked marks when two moves share a square, tap a shaded square to see that move and its engine line, a dark edge around every grade colour, one tab stop for the move list with up and down arrows, and the dead `--stage-aura` hook removed. Design lint raw hex 78 → 27 (budget 81 → 30), same pixels. Carried over from an unfinished 2026-12-07 session, then tested.
- **Changed (Insights branch):** Insights' "average accuracy" is now the mean of the review screen's own scores (`averageReviewerAccuracy`), not the centipawn formula (the sample games read 58.7 against 70.6–86.1 in their reviews; now 78.1). The share-card, summary and bot-report fix (`6d6593b`) was already live.
- **Fixed on the way:** `--pure-white` was used and never defined (the on-board numbers would have drawn black on black). A unit test now fails on any undefined CSS variable; eight older ones on `main` are listed in it, not changed.
- **Verified:** Vitest 522/522 on the heat map branch (488 on the Insights branch). Playwright, full run: `main` 219 passed, 0 failed, 18 skipped; heat map branch 218 passed, 1 failed, 18 skipped; Insights branch 221 passed, 1 failed, 18 skipped. The one failure both times is the WebKit last-10 picture test (`review-picker.spec.ts:89`, a page error from the engine script when the test reloads); it passed 24 of 24 when run alone on both builds. New tests were each shown to fail when the code they cover is broken. Screenshots at 3 sizes, dark and light, identical before and after the token change except the achievement banner (timing). Real phone: not checked.
- **Owner's answers (same day):** merge the Insights branch and push `main` once; keep the cap at 10 candidate lines; define the eight CSS variables and fix the phone banner on their own branch with before and after pictures; accounts not yet; the player-model program is in (Today and a Lab trends tool, 8-game floor); the WebKit failure is a known flake, not to be chased; run the anti-slop audit next session.
- **Left open:** the owner's look at the heat map (pictures in the owner's vault) before anything merges; on a 390 px phone the on-board numbers are about 8 px tall; the eight undefined variables; `sw.js` sync on a real device.

## 2026-12-01 to 2026-12-07 — final design pass, share-card accuracy, icons and logo, three looks, Share menu
*Mac · Claude · commits `a89b539`…`f495263` (summary written 2026-12-09; the sessions did not file entries)*
- **Changed:** flat surfaces and motion rules (`FINAL-PASS-REPORT.md`); share card, copied summary and bot report print the review's accuracy (`6d6593b`, live 2026-12-03); knight-and-bars logo back everywhere with the full animated intro; drawn book icon (the CLAUDE.md rule now names `BOOK_ICON_SVG`); one Share menu for the five export actions; GoatCounter visit counter; a place for a sponsor (`ad-slot-2026-12-05`, unmerged); pieces and board follow the account (Chegga/Harbor, Chess.com/Meadow, Lichess/Tan); 44 px phone tap targets and `scripts/a11y-check.mjs` (`f495263`, local, not pushed).
- **Verified:** see `FINAL-PASS-REPORT.md` and the 2026-12-09 entry above for the counts.
- **Left open:** `f495263` not pushed; `launch/bio-ready-2026-12-02` exists only on the Windows PC.

## 2026-11-29 — Anti-slop polish pass and background-sync fix, pushed live
*PC · Claude · 2026-11-27 to 11-29 · commits include `2dc5acc`, `f75b563`*
- **Changed:** IBM Plex self-hosted, 7-step type scale, neutral black chrome, ink accent, no emoji or glows, flat review panel, Studio Lab as grouped lists, costs in pawns, turning point only on a 20-point swing, design lint in `verify` and pre-push. Emerald, ruby, amethyst and cyan accents removed; a new storage key put every visitor on ink. `sw.js` opens whatever IndexedDB version the app made; cache `chegga-cache-v4`.
- **Why:** owner: "pc build plus the sync fix, and push it live".
- **Fixed on the way (both caused by the pass):** "Connected as X" showed before a sync succeeded; achievement banners covered the review's step buttons.
- **Verified:** Vitest 461/461, build and lint clean; Playwright desktop + phone (119, 5 skipped) before the last small edits, 83 on the final build; WebKit 33 on four specs before the sync fix; axe contrast 0 failures. With 2 workers on the PC, engine tests time out from low memory.
- **Left open:** owner's look at the live site; real-phone check; closed-app sync not proven on a real device; merge the accounts backend or not.

## 2026-11-27 — Studio Lab launched; "merge everything"
*PC · Claude · commits `426a8f8`…`8cbee72`, `ad6545a`…`9801eb3`*
- **Changed:** every "Coming soon" feature launched as the **Studio Lab** (`#lab-section`): 19 tools in four groups, one at a time at its own address (`#open=<card id>`), with a "needs data" note. New: **Tactical motifs**, **Blunder DNA**, **Time trouble**. Merged two held crew branches: 429 backoff with jitter (`backoff.ts`; its fetch call broke every Chess.com request in browsers, fixed in `1550cb4`), and the coaching voice guide as `docs/coaching-voice.md`.
- **Why:** owner: "begin working on all the coming soon features", then "merge everything".
- **Verified:** Vitest 457/457; build clean. Before the merges, full Playwright: 175 passed, 2 WebKit failed (a memory flake; `lichess-history.spec.ts:72`, which fails on the old build too). After them: desktop smoke, lichess-history, tutorial, review-picker and lab pass; phone tutorial + smoke 23/23. WebKit not re-checked (pages crashed at 0.9 GB free RAM).
- **Left open:** not merged: `feature/accounts-sync-2026-11-23` (dormant magic-link endpoints on Neon + Resend; waits for the owner's yes) and 9 old branches that main supersedes or that would break it. `web/public/sw.js` opens IndexedDB at version 4 (`db.ts` is 5), so closed-app background sync cannot work.

## 2026-11-26 — Opponents' profile pictures in the Last 10 games list
*PC · Claude · commit `929ade0`*
- **Changed:** `opponentAvatars.ts` looks each Chess.com opponent up with `GET /pub/player/{name}` (`ChessComClient.getPlayer`): one at a time, never during a game download. Every answer, "no picture" included, is cached for a week in localStorage (`chegga-web:opponent-avatars`); a rate limit or network error stops lookups until the next visit. Only https links on `chesscomfiles.com` reach an `<img>`, checked again when the cache is read back; images load with no referrer. Lichess players, the sample games and players with no picture show initials. `PickerCard.site` now says where a game was played.
- **Why:** not recorded in that session's handoff (moved here as written, 2026-11-27).
- **Verified:** Vitest 409/409; build clean. Playwright `review-picker` (with a new picture test), `smoke`, `studio-layout`, `lichess-history` pass on desktop, mobile and WebKit. On phones the `lichess-history` tests now open the menu drawer first.
- **Left open:** failing before and after (checked on `d028319`): `tutorial.spec.ts:282`, `opening-insight.spec.ts:170` and 9 stale `live-verify.spec.ts` tests. `sw.js` opens IndexedDB at version 4 (`db.ts` is 5).

## 2026-11-26 — Review UI pass: left menu, icon buttons, Evaluation Flow, turning point
*PC · Claude · commit `e889edd`*
- **Changed:** the menu docks flush left, full height, and holds "Get connected." (side panel tabs: Games, Analysis; no sideways rail words). Every review control is an icon with a hover/focus pill and `aria-label` (`setIconButtonLabel()` in `main.ts`); play is dark blue in the centre of the step bar. Removed worst move, fix your mistakes, save key moments, the "position before" checkbox and the idle "Ready" line (`W`, `F`, `B` shortcuts remain). Phase names moved to a strip under the chart; the sticky step bar is opaque. One turning-point card (`renderTurningPoint`) replaced the chip ticker. `chooseTrailBend` / `splitTrail` got unit tests.
- **Why:** the owner's playtest review list, handed over as a plan from the Antigravity session.
- **Verified:** Vitest 389/389; build clean; `studio-layout`, `smoke`, `review-picker` pass on desktop, mobile and WebKit. Screenshots at 1366, 1920 and 390 px, dark, light and OLED.
- **Left open:** the 9 stale `live-verify.spec.ts` tests; the `sw.js` IndexedDB version.

## 2026-11-26 — Rebase onto the Mac layout, Desktop launchers, splash logo
*PC · Antigravity · commits `0af4d07`, `0e8b6a5`, `fbb4a48`, `d028319`*
- **Changed:** rebased the PC phone fix for `.review-buttons` (`mobile.css`) onto the Mac's `9eff407` one-screen layout. Added paired Desktop launchers for the default (5174) and playtest (5175) builds, with IPv6 (`::1`) loopback detection. Split Vite's dev `cacheDir` per mode and animated the classic logo bars on the splash.
- **Started, not committed:** review-control icons (`icons.ts`), edge-safe trail curves (`trailGeometry.ts`, `playBoard.ts`), and a two-tab side panel (`studioMenu.ts`). The next session finished them.
- **Verified:** Vitest 371/371 (32 files); `tsc && vite build` clean.
- **Left open:** the UI review list the owner gave (left menu, review buttons, Evaluation Flow, turning points), handed to Claude as a plan in the owner's vault.

## 2026-11-25 / 2026-11-26 — Playtest round, startup splash, and one-screen shell layout
*Mac · Claude · commits `27af3fb`, `2fad757`, `bbdeba0`, `784370d`, `b32e895`, `9eff407`*
- **Changed:** Removed Operating/Playing view toggle (single layout), added Customize/Feedback dialogs, folding right games panel, last-10 list with search, real captured-piece art, new 10-line move heatmap (`renderTrails` in `playBoard.ts`), movetext-based stats load speedup (~4 min -> <5 s), `playtest` seed mode (`npm run dev:playtest`, `fetch-playtest-games.mjs`, `playtestSeed.ts`), `splash.ts` knight startup screen, and `9eff407` one-screen `shell.css` layout commit.
- **Verified (as of `784370d` on Mac):** Vitest 371/371, build clean; `9eff407` committed the 8 remaining working-tree files for handoff to desktop.

## 2026-11-25 — Phone fix for the review buttons; full suite run
*PC · Claude · commit `6ec73bd`*
- **Changed:** `web/src/mobile.css` — `.review-buttons` is a wrapping flex row on phones, not a 4-column grid. "Fix your mistakes" no longer covers "Your worst move".
- **Verified:** Vitest 366/366; build clean; no overlap or overflow at 320/360/390/412 px on Chromium and WebKit; `review-picker` passes on desktop, mobile and WebKit. Full Playwright: 125 passed, 14 failed, 5 skipped.
- **Found, not fixed:** 9 stale `live-verify` tests; `smoke.spec.ts:119` on WebKit; WebKit memory flakes at 2 workers; `sw.js` opens IndexedDB v4 while `db.ts` is v5.

## 2026-11-23 — Front-End Overhaul: Borderless Edge-to-Edge Layout, 2x3 Launchpad, Operating vs. Playing Views & Background Sync
*PC · Antigravity*
- **Changed:** Removed outer card borders and miniature inner borders across Get Connected, Studio Menu, Daily Training Set, and Previously Played Games; expanded `.wrap` to 100% edge-to-edge width; transformed Studio Menu into a 2×3 panel-style launchpad window distinguishing Operating View (`data-orientation="operating"`) from Playing View (`data-orientation="playing"`); simplified Get Connected to heading, `✕`, description, site selector, and username input (removed demo and batch analyze controls); removed redundant Play, Stockfish WASM, and Feedback header buttons; wired while-playing and closed-app Service Worker background sync (`web/src/backgroundSync.ts`, `web/public/sw.js`).
- **Verified:** Vitest 366/366 passed (32 files), `npm run build` clean, Playwright desktop + mobile E2E suites 31/31 passed.

## 2026-11-05 — WAVE Accessibility, Anti-Slop Polish & Studio Menu Fold
*PC · Claude · commits `4d68bc5`, `eeb24d2`, `ee7c593`, `f8946a7`*
- **Changed:** Fixed WAVE errors (empty evict button, SVG `aria-hidden`, redundant titles, lifted `--muted-dim`, 0.75rem font floor, light/OLED dark-repaint fix, dark accent variants for light mode, mobile review grid & 72px board square allowance), removed side-tab stripes and bounce easing off routine controls, and added Studio Menu rail/drawer fold (`studioMenu.ts`).
- **Verified:** Vitest 357 passed, build clean, mobile & desktop review-picker headless flows green.

## 2026-11-04 — 1-Click Graphic Review Card Generator, WCAG 2.1 AA Screen-Reader Live Review & Export Actions

*PC · Antigravity · shareable graphics, accessibility, game review polish*
- **Changed:**
  - Implemented **1-Click Shareable Game Review Card Generator** (`web/src/shareCard.ts`): renders a 1200x675 (16:9) broadcast graphic badge with match metadata, player ratings, opening, large accuracy %, centipawn loss, move quality breakdown, advantage flow curve, and highlighted key turning point.
  - Added Export Card buttons to both `#review-panel` and `#post-game-report` with automated PNG image clipboard copy (`copyReviewCardImage` via `ClipboardItem`) and fallback instant file download (`downloadReviewCardImage`).
  - Added review keyboard shortcut <kbd>G</kbd> for instant review card export alongside <kbd>S</kbd> (text summary), <kbd>C</kbd> (PGN), and <kbd>D</kbd> (download).
  - Added bespoke `iconImage` vector SVG to `web/src/icons.ts`.
  - Implemented **WCAG 2.1 AA Screen-Reader Accessibility** on review steps: enhanced `#review-caption` with `aria-live="polite" aria-atomic="true"`, with dynamic auditory `aria-label` announcing move notation, tactical motif, root cause, and material impact on blunders.
  - Added unit test suite in `web/tests/unit/shareCard.test.ts` (5 tests), expanding unit test count to 357 passing tests (100%).
- **Why:** Delivers 1-click shareable review graphic cards for social sharing / personal save, expands review keyboard accessibility, and completes WCAG 2.1 AA live review compliance for assistive technologies.
- **Verified:** 357 unit tests passing (`npm test`), production build clean in 1.07s (`tsc && vite build`), desktop Playwright smoke suite (12/12) and mobile Playwright smoke suite (12/12) passing.
- **Left open:** Physical device testing for touch responsiveness on real iOS/Android hardware.

## 2026-11-04 — Key Turning Points Storyline Bar, Precomputed Tutorial Evals, Responsive Overflow Fix & E2E Suite Alignment

*PC · Antigravity · review UX, onboarding performance, responsive layout*
- **Changed:**
  - Implemented **Key Turning Points & Storyline Bar** (`computeStorylineMoments` in `web/src/gameReview.ts`, `renderStorylineBar` in `web/src/gameReviewView.ts`, styled in `web/src/style.css`): automatically identifies the decisive game pivot, blunders, brilliancies, and major tactical swings. Renders a chronological chip bar (`.review-storyline-container`, `.storyline-chip`) below the eval graph where clicking any moment jumps the board and timeline directly to that critical move.
  - Built precomputed evaluation and candidate lookup cache (`web/src/tutorialEvalCache.ts`, seeded into `candidateAnalysis.ts`) pre-filling depth-14 candidate lines for onboarding and sample positions, making example game review load instantaneously.
  - Fixed responsive mobile viewport layout blowout: resolved 210px horizontal overflow at `<1040px` viewports in `web/src/style.css` by resetting grid children to `grid-column: 1 !important; grid-row: auto !important;` with `min-width: 0; max-width: 100%`.
  - Fixed HTML strict-mode duplicate ID bug across 5 sample game cards in `web/src/emptyStates.ts`.
  - Updated Playwright E2E smoke tests in `web/tests/e2e/smoke.spec.ts` and `web/tests/e2e/live-verify.spec.ts` for the 3-column studio layout, getting 100% of desktop (26/26) and mobile (24/24) checks green.
  - Configured Vite `chunkSizeWarningLimit: 650` for lazy-loaded Three.js `board3d.ts`.
- **Why:** Full push across Chegga: aligning E2E smoke verification with the recent studio overhaul, resolving mobile scroll overflow, accelerating onboarding, and delivering interactive game turning points for game review.
- **Verified:** 352 unit tests passing (`npm test`), production build clean (`tsc && vite build`), Playwright desktop smoke suite passing (26/26), and Playwright mobile smoke suite passing (24/24).
- **Left open:** Physical device testing for touch responsiveness on real iOS/Android hardware.

## 2026-10-29 — Tactical Motif Engine, Blunder DNA, Punishment Refutation & Habit Mirror

*PC · Antigravity · analytics & cognitive UX*
- **Changed:**
  - Expanded `web/src/blunderTagger.ts` with deterministic tactical motif detection (`fork`, `pin`, `skewer`, `back_rank`, `trapped_piece`) alongside `hung_material`, `missed_mate`, `allowed_mate`, and `missed_capture`.
  - Built the **Blunder DNA** extraction engine delivering a structured breakdown: Motif, Root Cause (Time Rush $\le 2.5$s, Clock Panic $\le 10$s, Tunnel Vision, or Tactical Blindspot), and Centipawn/Piece Damage.
  - Added visual **Blunder DNA Capsule** (`.blunder-dna-capsule`, `.dna-pill`) displayed directly above the review board on mistakes and blunders.
  - Implemented **Interactive Punishment Refutation Trail** (`#review-punishment`): one-click toggle to play the opponent's punishment on the board with refutation trail arrow, source indicator, and instant toggle back to played position.
  - Added **Geometric Threat Radar** (`#review-threat-radar`): toggles high-contrast tactical tension laser arrows from attackers to victims.
  - Built **The Thinking Sweet Spot** (`computeThinkingSweetSpot` in `gamePatterns.ts`) analyzing move accuracy and blunder penalties across 6 time-spent intervals, rendered with an interactive pace chart in `profileView.ts`.
  - Built **The Mirror of Habits & Error Spiral Index** (`computeTiltIndex`, `computeMirrorOfHabits`): aggregates recurring motif leaks, detects tilt blunder streaks, flags most endangered pieces, and provides a 1-click **Train This Leak ⚔️** action that jumps directly into the Leitner trainer focused on that motif.
- **Why:** Owner requested deeper chess insights beyond centipawns and better visual representation of blunders, mistakes, and recurring player habits.
- **Verified:** 349 unit tests passing across 30 files (`npm test`), production build passing cleanly (`tsc && vite build`), and Playwright E2E smoke suite 100% green (24/24 tests across desktop and mobile profiles).
- **Left open:** Real-device mobile validation and high-volume Safari/WebKit IndexedDB batch testing.

## 2026-10-29 — responsive iPhone & desktop overhaul with light, dark, OLED modes and accent customization

*PC · Antigravity · front-end overhaul & design*
- **Changed:**
  - Added theme and color customization engine (`web/src/theme.ts`) supporting **Dark Mode** (default broadcast studio), **Light Mode** (high-contrast daylight paper with crisp borders), **OLED Black** (`#000000` power saver), and **System Auto** mode.
  - Implemented 6 Studio Accent Color themes (`amber` Studio Gold, `emerald`, `sapphire`, `ruby`, `amethyst`, `cyan` Cyber Cyan) with reactive board aura lighting, badge accents, and focus rings.
  - Added one-click `#theme-toggle-btn` in header for instant mode switching, and a dedicated "Appearance & Theme" block with mode selector pills and interactive accent color swatches in the `⚙ Settings` popover (`.studio-settings-popover`).
  - Optimized for mobile/iPhone and small viewports: added `viewport-fit=cover`, safe-area insets (`env(safe-area-inset-top/bottom)`), dynamic chessboard scaling to viewport width (`min(100vw - 24px, 480px)`), 44px touch targets on review steppers and buttons, horizontal swipeable mini-board game picker, floating settings sheet on phones, and increased mobile jump-nav `scroll-margin-top` to 68px.
  - Added anti-flash inline script in `web/index.html` and 6 automated unit tests in `web/tests/unit/theme.test.ts`.
- **Why:** Responsive design pass across all devices (iPhone, iPad, desktop) and complete visual customization requested by owner.
- **Verified:** 338 unit tests passing (`npm test`), production build passing cleanly (`tsc && vite build`), and Playwright E2E smoke tests passing 100% on both mobile and desktop profiles (12/12 mobile, 12/12 desktop).
- **Left open:** Physical device testing for touch responsiveness on real iOS/Android hardware.

## 2026-10-29 — cross-platform pre-push verification git hook wired

*PC · Antigravity · git hooks & tooling*
- **Changed:** Created tracked cross-platform `.githooks/pre-push` gate and updated `.git/hooks/pre-push` to forward to it (with local `git config core.hooksPath .githooks` configured). Added wrapper scripts `scripts/pre-push.sh` and `scripts/pre-push.ps1`, and added `pre-push`, `verify`, and `test:smoke` scripts to root `package.json`. The hook executes `npm test` (332 Vitest unit tests across 27 files) and `npm run build` (`tsc && vite build`), handles POSIX/Windows/macOS PATH resolution, skips branch deletions, and exits with non-zero code on failure. Supports `CHEGGA_SKIP_PRE_PUSH=1` and optional `CHEGGA_RUN_SMOKE=1` desktop Playwright smoke verification.
- **Why:** Prevent pushing regressions or broken builds to GitHub. Closes the longstanding Next Up item in `CLAUDE.md`.
- **Verified:** Tested `git push --dry-run` (both clean pass and intentional assertion failure in `timePressure.test.ts` blocking push with exit code 1), verified `CHEGGA_SKIP_PRE_PUSH=1` escape hatch, and tested `powershell -File scripts/pre-push.ps1`, `npm run pre-push`, `npm test` (332/332 passed in 4.99s), and `npm run build` (built in 1.58s).
- **Left open:** None for this task. Real-device mobile validation and Safari/WebKit high-volume sync remain on the backlog.

## 2026-10-28 — Broadcast Chess Studio front-end overhaul & declutter

*PC · Antigravity · Broadcast Studio UI*
- **Changed:** Overhauled the front end (`main.ts`, `style.css`, `gamePicker.ts`, `gamePickerView.ts`, `gameReviewView.ts`, `emptyStates.ts`, `todayView.ts`, `profileView.ts`) from a narrow `960px` single-column stack of 29 uniform grey panels into a `1360px` **Broadcast Chess Studio** split-stage workspace. Added `heroArt.ts` (animated SVG tactical board showcase with MultiPV Bezier trails and floating classification callouts) and `miniBoardSvg.ts` (8×8 vector mini-board previews with last-move highlights for Game Picker and Saved Positions cards, plus 5-pip Leitner mastery bars). Added reactive board stage aura lighting (`--stage-aura`), glowing SVG evaluation curve with time-trouble heat bands, circular SVG progress ring in `todayView.ts`, radial move-quality donut chart + 2×2 bento layout in `profileView.ts`, compact `⚙ Settings` board drawer, and stripped redundant `.tagline` text walls across all cards.
- **Why:** Owner requested a complete graphic design and visual effects overhaul focused on decluttering the panel-heavy, text-block UI into an intuitive, visual website for both new and experienced players.
- **Verified:** `npm run build` (`tsc && vite build`), `npm test` (27 test files, 332 unit tests passing including `studioVisuals.test.ts`), and Playwright E2E suite (`smoke.spec.ts` + `review-picker.spec.ts`, 28/28 Chromium desktop & mobile tests passing).
- **Left open:** Real-device mobile validation, high-volume Safari/WebKit IndexedDB sync testing, and wiring `pre-push` git hook.

## 2026-10-24 — docs restructured to the uniform standard

*Mac · Claude · docs only, no code touched*
- **Changed:** `CLAUDE.md` now opens with the big picture and follows the standard seven sections; the product's settled decisions moved in. Corrected: the repo is `Mbottega16/Chegga` and public (the old file said `EduSystems-Code/Chegga`, private), and the `pre-push` test hook is not wired yet. This file is new.
- **Why:** one structure across every repo — a short always-read file, and a log read only when needed.
- **Verified:** every line of the old `CLAUDE.md` checked against the new files. No code changed, so `npm test` was not re-run.
- **Left open:** none.

## 2026-10-17 — the state recorded in the old handoff

*From the old `CLAUDE.md`, word for word:*

- **Last Worked On:**
  - Keyboard accessibility & 64-square ARIA navigation on the chessboard (`9297dc9`).
  - Offline puzzle curation pipeline (`cf08692`, `curate_puzzles_offline.py`).
  - Leitner 5-box spaced-repetition blunder mastery, time-trouble clock panic visualizer, eval curve scrubbing, and PWA service worker offline caching (`c98ab4a`).
  - Interactive opening line drill in Play vs. Bot, review keyboard shortcuts cheat-sheet, PGN/NAG export suite, and candidate-move flowing trails (`f96f5d5`, `f6042de`, `9f20294`).
- **Current State (2026-10-17):**
  - `main` is clean, 230+ unit tests passing, production bundle builds clean and auto-deploys to `https://chegga-web.vercel.app`.
- **What Needs To Be Worked On Next:**
  1. Real-device mobile validation (test touch swipe gestures, 3D board pinch-zoom, and eval-curve scrubbing on physical iOS/Android screens).
  2. High-volume account sync validation on Safari/WebKit IndexedDB (1,000+ game sync batches + background Stockfish queue).
  3. Wire `npm test` into `.git/hooks/pre-push` so unit regressions block pushes automatically.
  4. Optional Vercel project/domain rename from `chegga-web.vercel.app` to `chegga.vercel.app`.

## Before 2026-10-17

See `git log`. Earlier session notes are kept privately in the owner's vault.
