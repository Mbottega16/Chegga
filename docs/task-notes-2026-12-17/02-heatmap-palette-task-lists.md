# Heat map finish and palette pass: build-ready task lists (2026-12-17)

Replaces `../task-notes-2026-12-11/02-heatmap-palette-remaining-tasks.md`, which is out of date: the heat map branch
(`heatmap-build-2026-12-09`) was merged into `main` on 2026-12-13 (`51063a4`), so its tasks 6 and 7 are done.
Nothing below is built. Every "Found" line was measured on the live site (https://chegga-web.vercel.app, 2026-12-17,
sample games, Chromium at 390 px and 1366 px) or read from the code.

## Where each requirement stands

| Requirement | State today | Evidence |
|---|---|---|
| 4. Heat map | **Built and live; two defects left; owner sign-off not recorded.** `REQUIREMENTS.md` still says "not finished", which is stale. | Key under the board, pawns given up on each arrow, tap a shaded square: all present on the live review. |
| 7. Palette ("black and Plex") | **Built and live; waits on the owner's look.** | `npm run lint:design`: 13 checks ok, raw colours 26 of 30. Anti-slop audit 72–78 against a floor of 85; the audit report says 85 is not reachable without design decisions. |

## A. Heat map — two build tasks, three owner items

### HM-1 Build — number labels are drawn under other moves' arrows
- **Found:** on the live laptop board, the "best" label on the square at the centre of the queen's rank is half hidden under another move's arrow (zoomed picture in the 2026-12-17 session; not committed). Cause in the code: each move's number label sits *inside that move's own group* in `renderTrails` (`web/src/playBoard.ts`, the `hm-gap` block, about line 1307), so a move drawn later paints its arrow over an earlier move's label.
- **Start:** write the failing test first. In a browser test (copy the set-up of `web/tests/e2e/heatmap.spec.ts`), with the sample game and `w` pressed, assert that in `.play-trail-layer` every `.hm-gap` comes after the last `.hm-head` in document order. It must fail on today's code.
- **Do:** draw all `.hm-gap` labels after all move groups (a second loop in `renderTrails`), keeping each label's `data-from` and `data-order` so `applyHeatFocus` still hides or fades the right ones (`.hm-focusing .hm-gap` is `display:none`; the move group's fade must still reach its label).
- **Finish line:** the new test passes; `heatmap.spec.ts`, `heatmapLabels.test.ts`, `npm test` and `npm run build` pass; a before and after picture of the same position shows the "best" label whole.
- **Stop rule:** if moving the labels breaks the focus fade, or the new test still fails after three tries, undo and write which of the two it was.
- **Size:** S–M. **Who:** Sonnet-tier.

### HM-2 Build — on-board numbers are about 7 px on a phone
- **Found:** the number text is `font-size: 2.4` units in a 100-unit board (`.hm-gap text`, `web/src/style.css` about line 1286). On a 390 px phone the board is 298 px, so the text is **7.2 px**; on the 1366 px laptop it is 15.8 px. The handoff already said "about 8 px".
- **Start:** add a 390 px browser test that reads the rendered font size of a `.hm-gap text` (font-size × board width ÷ 100) and fails under **10**. It must fail on today's code (7.2).
- **Do:** a CSS font size alone will not do it, because the label box is drawn in the same units (`gapWidth = chars × 1.35 + 1.2`, height 3.6 in `renderTrails`). Give `renderTrails` a scale (1 on a board of 420 px or more, up to about 1.45 on a 298 px board, i.e. 3.4 ÷ 2.4), apply it to text size and box size together, and redraw when the board is resized or turned.
- **Finish line:** the test passes (≥ 10 px at 390 px); the laptop size is unchanged (15.8 px); `heatmapLabels.test.ts` still shows no label on a piece; a phone picture before and after.
- **Stop rule:** if the larger labels cover neighbouring squares' labels (the placement test fails) after three tries, stop at 9 px and write the numbers.
- **Size:** M. **Who:** Sonnet-tier. **Order:** after HM-1 (same function).

### HM-3 Owner — look at the live heat map on your iPhone
- Open the live site, load the sample games, open a game, press the flame button. Tap a shaded square; read the numbers with your thumb near them.
- **Finish line:** a yes, or a note saying what is unclear. (No real-phone check has been done on this build.)

### HM-4 Owner — one design question the build cannot answer
- On a phone the grade key ("! Best, ✦ Excellent …, each number is the pawns it gives up") sits in the Analysis panel *below* the board and is not on the first screen. Want a one-line key directly under the board on phones? If yes, it becomes task HM-5.

### HM-5 Doc — make `REQUIREMENTS.md` true
- After HM-3 is a yes: change item 4 to "BUILT" with the three facts (key, pawns given up, tap a square) and tick the two boxes. **Done when** the file matches what the live site does. **Who:** anyone; needs the owner's yes first.

## B. Palette pass — one build task, four owner calls

### PAL-1 Build — lower the raw-colour budget to what it is
- **Found:** `npm run lint:design` reports raw colours **26 of 30** (`BUDGET.rawHex`, `web/scripts/design-lint.mjs` line 22). Budgets only go down.
- **Start:** run the lint and write the count. **Do:** set `rawHex: 26`. **Finish line:** lint ok at 26 / 26; adding one raw hex colour to a CSS rule makes the lint fail (try it, then remove it).
- **Stop rule:** none needed; one line. **Size:** S. **Who:** Haiku-tier.

### PAL-2 Owner — the look itself
- Look at the live site in dark, then in Light (Customize), on a phone and a laptop. REQUIREMENTS item 7 stays "waiting on the owner's look" until you say it looks right or name what to change. The light-mode pictures from the heat map review are in the vault (`assets/heatmap-review-2026-12-09/light-mode-check/`).

### PAL-3 Owner call, then build — "too many panels and pills" (audit rule 1)
- The audit counts 476 strings with card, panel, box or tile, and 124 with badge, pill or chip. The rule "at most one badge per view" is real but needs a by-eye pass per view with you, not a rename.
- **You pick** the first three views to thin out (suggestion: Review, Insights, the sample-games picker). Each view then becomes one task: **Start** = a picture and a count of badges on that screen; **Do** = cut or merge until it has one badge; **Finish line** = a before and after picture, `lint:design` and the unit and browser tests pass; **Stop rule** = three tries, or any test that pins a badge's text fails and the owner has not said it can go.

### PAL-4 Owner call — the move-grade marks ✦ ✓ ✗
- The audit script counts them (and the chess piece glyphs) as emoji; the app's own lint reads emoji 0 of 0. `CLAUDE.md` rule 5 requires these marks beside the colour. Keep them (then the audit script needs fixing, PAL-5) or replace them (then the colour-plus-mark rule needs a new mark).

### PAL-5 Vault task (outside this repo) — stop the audit script counting chess pieces and short centred labels
- The anti-slop audit script lives in the vault, not here. If PAL-4 is "keep", exclude U+2654–265F and the three grade marks, and require four or more *body-copy* centred blocks for rule 19. The audit's own report puts the ceiling at 84 after that. **Finish line:** the audit on `main` rises with no app change, and the report says why.

## Order
HM-1 → HM-2 (same function, in this order) and PAL-1 can start now. HM-3, HM-4, PAL-2, PAL-3 and PAL-4 are yours; HM-5 and PAL-5 follow your answers.
