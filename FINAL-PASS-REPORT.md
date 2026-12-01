# Chegga: final design pass report

2026-12-01. Design, motion and copy only: no new features, no backend, no engine or game-data
changes. Written on local commits on `main`; pushing `main` deploys the live site.

## Result

| | Audit score | Findings |
|---|---|---|
| Before (`97170a3`, the live code) | **27 / 100** | 11 |
| After | **64 / 100** | 5 |

**The score did not reach 85.** This report takes the brief's other route: each remaining
finding is justified in one line. The two over-paneling findings (8 points each) count words
such as `card`, `panel`, `pill` and `badge` inside quoted source text, including class names and
test selectors. While both fire, the most the site can score is 84. Clearing them means renaming
those across the app and tests only to satisfy the pattern, so that was not done. The count
measures source text, so it does not show how many boxes a screen has either way.

Both runs used `python3 audit/audit.py web` (the script in the brief's package, not in this
repo) on a clean copy of each commit.

### Cleared

| Finding | Before | After |
|---|---|---|
| Neon colors | 36 uses | none |
| Gradients | 14 | none |
| Gradient text | present | none |
| Frosted-glass blur | 5 rules | none |
| Heavy shadows | 73 flagged | not flagged |
| Centered text | 10 uses | not flagged |

### Remaining

| Finding (audit's name) | Points | Why it stays |
|---|---|---|
| Over-paneling: card, panel, box (619 matches, limit 12; was 598) | -8 | Source names, not screen boxes; the rise includes new tests and selectors, and was not broken down further. |
| Over-paneling: badge, pill, chip (129, limit 6; was 135) | -8 | The same kind of source-name count. |
| Generic hero copy: "unlock" | -8 | Code identifiers and comments (such as `getUnlocked`); the built JavaScript and HTML contain no "unlock". |
| Emoji decoration (47; was 91) | -6 | Chess piece characters, move-grade glyphs, and a few in tests and comments. See decision 3. |
| Placeholder copy: "coming soon" | -6 | One code comment and tests that assert the phrase is absent; the built JavaScript and HTML do not contain it. |

### The audit's by-eye checks

Judged from sample-data screenshots only.

| Check | Judgement |
|---|---|
| Cookie-cutter section rhythm | This is a one-screen app, not a stack of landing-page sections. |
| Fake trust signals | No testimonials or user counts seen; sample data says the player is made up. |
| Substance above the fold | The board and the game list are on the first screen. |
| AI stock imagery | None identified. The raster logo is covered by the logo proposal. |
| Default type | IBM Plex Sans and Mono, self-hosted. |

## Screenshots

Sample data only. Some shots show an achievement banner; it leaves after about 4 seconds and
taps pass through it.

### Laptop (1366 × 768)

| Screen | Before | After |
|---|---|---|
| Home | ![Home before](docs/final-pass/home-laptop-before.png) | ![Home after](docs/final-pass/home-laptop-after.png) |
| Review | ![Review before](docs/final-pass/review-laptop-before.png) | ![Review after](docs/final-pass/review-laptop-after.png) |
| Profile (Insights) | ![Profile before](docs/final-pass/profile-laptop-before.png) | ![Profile after](docs/final-pass/profile-laptop-after.png) |

### Phone (390 × 844)

| Screen | Before | After |
|---|---|---|
| Home | ![Home before](docs/final-pass/home-phone-before.png) | ![Home after](docs/final-pass/home-phone-after.png) |
| Review | ![Review before](docs/final-pass/review-phone-before.png) | ![Review after](docs/final-pass/review-phone-after.png) |
| Profile (Insights) | ![Profile before](docs/final-pass/profile-phone-before.png) | ![Profile after](docs/final-pass/profile-phone-after.png) |

## Reel 1: 18 rules

| # | Rule | Status | What and where, or why |
|---|---|---|---|
| 1 | Purple gradient | FIXED | All gradients removed; neon move-grade, empty-state and share-card colors replaced. |
| 2 | Radial glows | FIXED | Glow shadows, board aura and screen-edge glow removed. |
| 3 | Gradient text | FIXED | The clipped gradient on `.play-piece` is a solid color. |
| 4 | Extra badges | FIXED | Brilliant sparkle and the Lab's repeated "Ready" removed, pills squared, badge labels quieted. Move-grade badges stay: they are data. |
| 5 | Two CTAs max | PASS | No screen checked shows more than two filled buttons. |
| 6 | Emoji overload | FIXED | Icon and status-line emoji became SVG icons or words. Chess notation stays (decision 3). |
| 7 | Readable type | PASS | IBM Plex on a 7-step scale, already live (decision 2). |
| 8 | Benefits first | FIXED | The connect panel and social image lead with "See where your games turned." |
| 9 | Specific copy | FIXED | "unlock", "elevate" and hype removed from visible copy; centipawns shown as pawns; themed puzzles name their themes. |
| 10 | One accent color | FIXED | Ink was already the one accent; the share card now uses gold on the wordmark only. Other color carries meaning (grade, result, evaluation). |
| 11 | 4-point spacing | FIXED | Off-grid spacing snapped to 4px (1-2px nudges excepted); lint budget 0. |
| 12 | Type hierarchy | FIXED | Insights leads with one large figure; settings and review labels use sentence case. |
| 13 | Visual priority | FIXED | Close and Discard are quiet; the Lab puzzle board resizes so feedback is on screen at 768px tall. |
| 14 | Corner radius | FIXED | Two radius tokens, 8px and 4px; lint budget 0. |
| 15 | Selective glass | FIXED | All backdrop blur removed. |
| 16 | Scannable cards | FIXED | Insights is a ruled list; the share card is flat. |
| 17 | Interaction cues | PASS | Hover and press respond quickly; focus rings are kept. |
| 18 | Premium assets | DECISION NEEDED | The SVG pieces and new social image hold up. `logo.png` is a raster knight in colors the app no longer uses (decision 1). |

## Reel 2: 19 principles

| # | Principle | Status | What and where, or why |
|---|---|---|---|
| 1 | Exaggeration | NOT APPLICABLE | The candidates (such as shaking on a wrong puzzle answer) happen on move entry, where animation is banned. Color, words and sound answer instead. |
| 2 | Origin awareness | FIXED | Dialogs grow from the button that opened them (`studioMenu.ts`); popovers grow from the corner they hang from. |
| 3 | Staggering | FIXED | Lab, Today and Insights lists arrive in turn, once, within 280ms. |
| 4 | Squash and stretch | PASS | Buttons shrink slightly while pressed; the board does not. |
| 5 | Rubber banding | NOT APPLICABLE | There is no custom drag-scroll; scrolling is native. |
| 6 | Doherty threshold | PASS | Sound and status answer at once, "Analyzing…" shows while the engine works, the splash minimum is 280ms. Response times were not timed separately. |
| 7 | Anticipation | NOT APPLICABLE | A wind-up would delay actions that are used constantly. |
| 8 | Fitts's law | PASS | Main actions are large and the dialog close is 40px. Not every target was measured; the phone "Start" in Today is about 54 × 36px. |
| 9 | Slow in, slow out | FIXED | Shared `--ease` and `--ease-out` tokens. |
| 10 | Hick's law | DECISION NEEDED | The review panel has about a dozen icon buttons, five of them for export (decision 4). |
| 11 | Follow-through | NOT APPLICABLE | Extra motion after an element lands works against the timing limit and a quiet analysis tool. |
| 12 | Arcs | PASS | Confetti falls on arcs and heatmap arrows curve. Pieces move instantly. |
| 13 | Von Restorff | FIXED | Only the next Today "Start" is filled; in Insights only "Practice this line". |
| 14 | Timing | FIXED | CSS motion is under 300ms (lint and browser tests). Exceptions: loading loops, native smooth scroll (instant with reduced motion), and the tutorial's typed text (decision 5). |
| 15 | Interruptible motion | FIXED | A tap or key clears confetti, a second click settles a panel slide, Esc closes dialogs. |
| 16 | Secondary action | PASS | Move sounds back up the grades; confetti marks only the end of a flow or an achievement. |
| 17 | Solid drawing | NOT APPLICABLE | The interface is flat by design. |
| 18 | Frequency of use | FIXED | Nothing animates on move entry, board taps or review stepping: confetti, shake, flash, count-up, floating labels and the evaluation-bar tween were removed there. Browser tests cover stepping and playing a move. |
| 19 | Peak-end | FIXED | Stepping into a review's last move shows "Review complete. N of your M graded moves were Good or better." Finished flows get a short confetti pop. |

## Where a rule conflicts with a chess tool

- **Motion.** The most frequent actions are moves and review steps, so the ban on animating them
  outranks exaggeration, anticipation and follow-through.
- **Emoji.** Piece characters and grade glyphs are notation. Every grade must pair its color with
  a glyph for colorblind players.
- **One color.** Move grades, win and loss, and the evaluation curve need their own colors.

## Accent picker

Kept, with three choices: **Ink** (default), **Gold** and **Harbor blue**. The settled look is
"black and Plex", the neon choices were already gone from the live code, only one accent applies
at a time, and none of the three is the green, red, purple or cyan that `web/DESIGN.md` rules
out. Gold keeps the earlier default available. Only the settings labels changed.

The brief asked to keep Studio Gold as the default and Inter as the typeface. The repo documents
record a later owner decision (2026-11-27: ink accent, IBM Plex), and the brief says they
outrank it, so that look stayed.

## Move-grade colors

The default Brilliant, Miss and Book colors changed to `#82d1ed`, `#c4648c` and `#ded2ba`, and
the colorblind set to `#4ce6c7`, `#cf5980` and `#b69c68`. In a simulation of protanopia and
deuteranopia (Machado model, smallest CIE76 distance for the three changed colors), the default
set is about unchanged (31.7 before, about 31 after) and the colorblind set improved (2.2 before,
24 or more after). This is a simulation, not a test with colorblind players.

## Logo proposal

Details: [proposals/logo/README.md](proposals/logo/README.md). **The live logo is unchanged.**
The app has two unrelated marks today: the knight in `logo.png` and the checker tile in the menu.

| Concept | Strength | Risk |
|---|---|---|
| **A. Lifted square** (recommended) | Clearest at 16px; shows "where the game turned" | Could read as a generic grid |
| B. Board C | Keeps the menu mark and the initial | Gaps blur at 16px |
| C. Brilliancy `!!` | Straight from chess notation | Reads as a warning; thin at 16px |

Not done: trademark or reverse-image search, competitor comparison, outlined lockups, favicon and
app icons.

## pixelfx verdict: use none

All four candidate moments (capture, check, checkmate, promotion) happen as a move is made or
stepped, where animation is banned. None of the 244 effects runs under 0.3s (the shortest is
0.3s), and pixel art with additive glow clashes with the flat design. Judged from the skill file
and catalog; no effect was rendered.

## Tests and build

| Check | Result |
|---|---|
| Unit (Vitest) | 466 of 466 passed, 41 files |
| Production build | passed |
| Design lint | every count within budget |
| Browser (Playwright: desktop, phone, WebKit) | 195 passed, 0 failed, 9 skipped |
| The same suite on the old code | 176 passed, 1 failed, 9 skipped |

- **New:** `tests/e2e/design-pass.spec.ts` (6 tests), `tests/unit/reviewFinish.test.ts` (3) and
  2 share-card tests. Five of the browser tests and the share-card tests were shown to fail
  without the change. The Lab status test was not. For the review-finish tests, a deliberately
  broken version failed 2 of 3.
- **Updated for the new design or wording:** `classificationColors`, `gameReview`,
  `postGameReport`, `shareCard` and `timeTrouble` unit tests; `review-picker` and `smoke`
  browser tests. `live-verify` now uses Option+Tab for Safari tabbing. No test was deleted.
- **Flake:** the WebKit avatar test in `review-picker.spec.ts` failed in some repeat runs on
  both the new code (3 of 18) and the old (1 of 18).
- **Design lint** gained budgets for gradients, blur, neon, shadows, spacing, radius and slow
  motion.

## Found, not fixed (outside a design pass)

**Accuracy numbers disagree.** For one sample game the share card shows 62.4% and the review
shows 86.1. `shareCard.ts` uses `accuracyFromCpLoss`; the review uses `gameAccuracy`. Insights
also uses the older formula. When no moves are scored, `buildShareCardData` falls back to 85.
This should be fixed before people share cards.

## Decisions for the owner

1. **Logo:** A (recommended), B, C, or keep today's. The full icon set follows the pick.
2. **Look:** confirm "black and Plex" over the brief's gold and Inter. Recommended: keep it.
3. **The 📖 Book glyph** is the one picture-style emoji among the grade glyphs. Replace it with
   an SVG icon (which also means editing the rule in `CLAUDE.md` that names it), or keep it.
4. **Export buttons:** fold the five into one Share menu? Recommended: yes, as its own change.
5. **Tutorial text** types itself out, and a click completes it. Keep, or show it at once?

## Not checked

- No real phone and no real account; screenshots and browser tests use sample or test data.
- Response times and most touch-target sizes were not measured.
- The anti-slop skill in the brief was followed by reading its files; it was not installed.
