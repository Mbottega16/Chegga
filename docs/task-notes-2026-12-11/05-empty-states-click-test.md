# Empty and pre-data states, click-tested in real browsers, 2026-12-11

New test: `web/tests/e2e/empty-states.spec.ts` (20 tests, run on Chromium desktop, Pixel 7 emulation and
WebKit/iPhone 14 emulation = 60 runs). Pictures: run with `EMPTY_SHOTS=<folder>`.

What it clicks:
- **Home screen with no account:** the games list shows its waiting state and the sample-games button; the
  review stays hidden; every "Sync your games" style button leads to the username field; "Try the sample games"
  fills the list.
- **Each of the 19 Studio Lab tools, opened with no games** (`#open=<card>`): the 3 tools that need nothing
  (Themed puzzles, Endgame drills, Achievements) open with content; the other 16 show a note with the tool's
  name, what it needs and at least one working button, with the half-built card hidden behind it. "Connect your
  account" lands on the username field. "Try the sample games" fills the tool and the note steps aside.
- Every step: no thrown errors, no console errors, no sideways scroll (2 px allowed).

**Found by it and fixed (CSS only, `web/src/lab.css`):**
1. **Vision trainer** with games loaded: its board is wider than the tool column on a 1280 or 1366 px laptop,
   so the page scrolled sideways by 182 px and the board ran off the right edge. The Lab's board squares now
   also follow the column's width (same container-unit rule the main board already uses).
2. **Tactical motifs** with games loaded: the motif list and its detail sat side by side in a ~380 px column and
   the "Train it" and example buttons ran 59 px off the screen. Below 640 px of tool width they now stack (as on a
   phone) and those buttons wrap their words.
Both tests failed before the change and pass after it; at 1920 px nothing changes.

Not changed, for the owner: on a 390 px phone a tool opens below the big board, so its note starts about 1,100
px down (it is in view on a 915 px-tall phone screen, but only just).

Checked against the August notes (`plans/redesign-notes.md`, "#5 Empty / pre-data states ... not click-tested"):
the ten skeleton cards it names are now the Lab tools above; their "Sync your games" button became the note's
"Connect your account" plus "Try the sample games", and both work.

**Checks after the CSS change:** `npm test` 488 of 488; `npm run lint:design` ok; `npm run build` ok; full
browser suite 285 passed, 0 failed, 18 skipped (the same 18 as before; WebKit's known `review-picker.spec.ts:89`
flake did not show).
