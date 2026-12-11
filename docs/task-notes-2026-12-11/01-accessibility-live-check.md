# Accessibility check of the live build, re-run 2026-12-11

Ran `web/scripts/a11y-check.mjs` against https://chegga-web.vercel.app/ (headless Chromium; laptop 1366x768
for the keyboard, Pixel 7 for touch; sample games loaded, one review open). Raw output: `01-a11y-live.json` (next to this file),
written by the script. Earlier run: 2026-12-07 on commit 477fb03, before the 44 px fix was pushed.

| Check | Result on the live build |
|---|---|
| Focus states | **Pass.** 70 of 70 tab stops on the home screen and 70 of 70 in an open review show a visible ring (outline or shadow). None is zero-size. |
| Tab order | **Pass, one burden (unchanged).** Home: skip link, username field, Sync games, Menu, then the page links, Customize, Feedback, Studio Lab, Sync, Dark. Review: board, Analysis, panel toggle, Move heatmap, Review as Black, shortcuts, the six grade counts, chart dots, then the move list. The move list puts every move in the tab order (47 stops in the sample game). |
| Chart info without hover | **Pass.** All 7 eval-graph dots are focusable buttons with a spoken name ("11. h4: your Blunder"); the graph has a label; no `data-tip` element lacks an `aria-label`. |
| Touch targets on a phone | **Pass at WCAG 2.2 AA (24 px), with two groups short of that.** The 2026-12-07 fix is live: the bot-strength slider and the four play-option checkboxes are now 44 px high (were 16 and 13). Still under 24 px: the 7 eval-graph dots (10 px). WCAG allows this because the move list does the same job. 61 more are 24 to 43 px: 47 move-list rows (36 px high), 6 grade counts (44 x 36), Sync and Dark (34), New game (34), Undo (36), the ad-space fold (32), Settings (28), the skip link (36), one board square (39). These pass AA but not the house 44 px phone rule. |

Left as-is on purpose: the 61 targets between 24 and 43 px. Raising the move-list rows to 44 px makes the
review list longer on a phone, which is a look decision for the owner.

Re-run: from `projects/chegga/app/web`, `node scripts/a11y-check.mjs https://chegga-web.vercel.app/ <folder>`.
