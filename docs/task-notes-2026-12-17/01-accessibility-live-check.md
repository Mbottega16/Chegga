# Accessibility check on the live build — re-run 2026-12-17

The 2026-12-11 check (`../task-notes-2026-12-11/01-accessibility-live-check.md`, script `web/scripts/a11y-check.mjs`) covered the home screen and one review. This run adds all 20 Studio Lab tools, the picker and a phone-size pass with a new script (`web/scripts/a11y-audit.mjs`), and it counts a hidden or 1 px control as a tab stop. That is why it found two defects the earlier run did not: the invisible `#sync-btn` stop (the earlier note listed "Sync games" as a normal stop) and the small Weekly plan, Road and Curriculum Map controls (those screens were not visited). The earlier results (focus rings, chart info, 24 px line) still hold.

Site checked: https://chegga-web.vercel.app (live bundle `index-CZfnHagq.js`), headless Chromium, with the sample games loaded.
Sizes: laptop 1366×768 (keyboard) and phone 390×844 (touch events).
Screens: landing, sample-games picker, a game review, the Studio Lab list and all 20 Lab tools — 46 screen checks.
Pictures: `../a11y-2026-12-17/focus-*.png`. Tool: `web/scripts/a11y-audit.mjs` (`node scripts/a11y-audit.mjs <url> <out.json>`). Raw numbers were read from its JSON; not committed (670 KB).

## Result in one line
Keyboard order and focus styles pass. Two real defects were found and fixed in the code (not yet live). Two items are left for the owner.

## 1. Keyboard tab order — pass, one defect fixed
- About 1,000 tab stops were walked. Order on the landing page: skip link → logo → site/username → menu → Customize/Feedback/Studio Lab → Sync/Theme → board → panel tabs → import → filters → sample games → footer links. Sensible, no traps, no positive `tabindex`.
- **Defect (fixed):** a hidden "Sync games" button (`#sync-btn`) took a tab stop on every screen and showed nothing when focused (1×1 px). Now `tabindex="-1"`; pressing Enter in the username box still submits. Fix: `web/src/main.ts`.
- **Left (note):** in a game review, the move-list buttons come in the tab order *after* the step buttons but sit above them on screen (about 300 px). A screen-reader or keyboard user meets them in a different order than a sighted user sees. Fixing it means reordering the page layout; not done.
- Not a defect: the arrow buttons "Next move" / "Jump to last move" are skipped when the review opens on the last move (they are disabled there).

## 2. Focus states — pass
- Every one of the ~1,000 stops changes look when focused (the check was proven able to fail on a control with `outline:none`).
- Sample rings: 2 px solid ink (white) outline on the board tabs, step buttons, heat-map button and move chips. Pictures: `../a11y-2026-12-17/focus-*.png`.
- Icon-button name labels (`data-tip`) appear on keyboard focus (7 of 7 enabled ones).

## 3. Chart tooltips that need a mouse — no information is hover-only
- Hover-only text found: phase pills in the review (`title="Opening: 96.6 accuracy"` — the page already shows the rounded number), and the Trends column header (`title="Walked into mate per 100 moves"` — the same words are in the chart legend and the chart's accessible description). Nothing is lost without hover.
- The picker's mini-board replay runs on mouse-hover only; it is decoration.
- The evaluation curve is scrubbed by drag/touch; the step buttons and arrow keys do the same job.
- **Left (owner call):** on a real phone the icon-only review buttons (heat map, flip side, step arrows, play, share — 8 of them) show no label, because the labels appear only on hover or keyboard focus. Screen readers do read them. Showing short text labels on phones is a design choice. This is from reading the CSS (`review.css` 717–726); a headless browser cannot switch to a real touch pointer, so it needs your iPhone.

## 4. Touch-target sizes (phone, 390 px)
Line used: 24 px is the minimum (WCAG 2.5.8); the app's own phone controls are 34–36 px; Apple's guide is 44 px.
- Under 24 px, before the fix: Weekly plan "Go →" ×17 (50×23) and checkbox rows ×6 (18 px tall), Road to a rating "Practice this →" (108×23), and 77 prerequisite pills in the Curriculum Map (19 px, when opened).
- **Fixed:** these now reach 36 px on a phone (`web/src/mobile.css`, end of file). Local build: Weekly plan and Road go from 24 to 0 targets under 24 px; Curriculum Map pills are all 36 px.
- Left under 44 px: most review and picker controls are 34–36 px (move list rows 36, Review/Undo/New game 34–36, board squares 36 — eight squares on a 390 px screen). All are above 24 px. Raising them all to 44 is a layout decision.
- Laptop-only: the bot strength slider is 16 px tall and a few bot-panel checkboxes have 19 px rows. Mouse use only; not changed.

## What the check could not see
- Headless Chromium reports a mouse pointer even when set up as a phone, so the two touch-only style rules (`hover: none`) were not exercised. The iPhone Safari pass in `context.md` still stands.
- WebKit was not run for this audit (the WebKit demo test failure is Task 3).
- Live bundle hash differs from the local build's hash; the live site is `b86c8e5` per `context.md`, local is `8a01c77` (a docs-only commit on top).
