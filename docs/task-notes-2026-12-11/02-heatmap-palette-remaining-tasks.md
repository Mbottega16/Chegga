# Heat map finish and palette pass: what is left, as build-ready tasks (2026-12-11)

The full lists were written 2026-12-07 and built 2026-12-09 on side branch `heatmap-build-2026-12-09`
(vault: `plans/chegga-heatmap-palette-build-tasks-2026-12-07.md`). This file checks that status against
the branch and lists only what is left. Nothing here is built or merged.

## Status claims checked against the branch (2026-12-11)

| Claim | Found |
|---|---|
| A1 key, A2 pawns given up, A3 shared squares, A4 tap a square are built | Yes: commits `5d94e39`, `d4767ec`, `add224d`. Browser test `heatmap.spec.ts`, reported passing on desktop, Pixel 7 and iPhone 14 emulation (not re-run here). |
| B1 grade colours on every board, with the dark edge | Yes: `gradeContrast.test.ts` (`51a2599`). |
| B2 raw colours to tokens | Yes: lint `rawHex` 27 against a budget of 30 (`8f20948`). |
| Tests pass | Yes: **522 of 522** unit tests, `npm run lint:design` ok, `tsc` clean (run in a temporary copy of the branch). Browser tests not re-run here. |
| Merges into `main` | Yes, with no conflicts (`main` is 5 commits ahead of the branch's base). |
| Merges with `css-variables-banner-2026-12-09` | **No.** Both add `web/tests/unit/cssVariables.test.ts`; git reports an add/add conflict. |

## What is left, in order

| # | Who | Task | Where | Proof | Done when | Size |
|---|---|---|---|---|---|---|
| 1 | Owner | Look at the heat map pictures and say what is unclear (A0, A7). | vault `assets/heatmap-review-2026-12-09/` (`main-today/` against `branch-new/`) | none | Owner's notes, then yes or no to merging. | S |
| 2 | Owner | Look at the light-mode pictures (B4). | `assets/heatmap-review-2026-12-09/light-mode-check/` | none | Owner says the light look is fine or what to change. | S |
| 3 | Owner | Real-phone pass: tap a shaded square, read the on-board numbers (A4). | the phone checklist `plans/chegga-phone-checklist-2026-11-29.md` | none | Owner's note on whether it works with a thumb. | S |
| 4 | Build | **Bigger on-board numbers on a phone.** The pawn-gap numbers are 2.4 units in a 100-unit board, about 8.6 px on a 390 px phone (the handoff already flags "about 8 px"). | `.hm-gap text` and `.hm-label text` in `style.css` (2.4 and 2.5), maybe a phone rule in `mobile.css` | New browser test at 390 px that reads the rendered height of a `.hm-gap text` node and fails under the chosen minimum; prove it fails by setting the size back. | Rendered text at least 10 px at 390 px, still clear of pieces (`heatmapLabels.test.ts` passes). **Wait for task 3**: the owner may want a different size. | S |
| 5 | Build | **Lower the raw-colour budget to what it is.** Count is 27, budget 30; budgets only go down. | `BUDGET.rawHex` in `web/scripts/design-lint.mjs` | `npm run lint:design` | Budget 27, lint ok. | S |
| 6 | Build | **Merge order and the test clash.** Merge `css-variables-banner-2026-12-09` first, then the heat map branch. On the second merge keep one `cssVariables.test.ts`: the CSS branch's version (no known-undefined list), because that branch defines the eight variables; the heat map branch's version lists them as known. | the two test files | `npm test` after both merges; the guard still fails if an undefined variable is added (try one). | Both merged on a side branch, 0 conflicts left, tests pass. **Needs the owner's yes to each merge.** | S |
| 7 | Build | After the merges: full browser suite on Chromium, WebKit and phone emulation, then re-take the shots. | `npm run test:smoke`, `scripts/heatmap-shots.mjs` | Pass count at or above `main`'s 219 / 0 failed; known WebKit flake `review-picker.spec.ts:89` excluded by the owner's rule. | New shots in `assets/`; counts written in the handoff. | M |
| 8 | Owner | Sign-off: tick REQUIREMENTS item 4 (heat map) and item 7 (palette). | `REQUIREMENTS.md` | none | Owner's yes recorded. | S |

Closed since the 2026-12-07 list: A5 (waiting state already on `main`), A6 (the owner kept 10 candidate
lines, "depth over count"), B3 (dead `--stage-aura`, removed on the branch).

Related, not part of this pass: the 61 phone touch targets between 24 and 43 px found in
`01-accessibility-live-check.md`.
