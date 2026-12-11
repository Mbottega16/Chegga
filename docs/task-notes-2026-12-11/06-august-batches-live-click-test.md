# The 2026-08-28 and 2026-08-29 batches, click-tested on the live build, 2026-12-11

Test: `web/tests/e2e/live-aug-batches.spec.ts`. Run it with
`SMOKE_URL=https://chegga-web.vercel.app npx playwright test live-aug-batches` (add `LIVE_SHOTS=<folder>` for
pictures). It is skipped when `SMOKE_URL` is not set, so the normal suite does not touch Featurebase or Tally.
Run on Chromium desktop, Pixel 7 emulation and WebKit/iPhone 14 emulation (21 runs: 16 as expected, 5 skipped
for a stated reason). Phone results are emulation, not a real phone.

The August "click-testing owed" list (`plans/redesign-notes.md`), item by item:

| Item (August) | Live build today | Result |
|---|---|---|
| Featurebase: does the header **Feedback** button open the panel, on the `chegga-web` board? | **There is no such button.** `feedback.ts` looks for `#feedback-btn`, which is not in the page markup, so the widget never loads. The menu's Feedback item opens the Tally dialog instead. Nothing from Featurebase is contacted. | **Gone (dead code in `feedback.ts`).** Owner call: remove it, or put the button back. |
| Tally: does the iframe render when Feedback opens? | The dialog opens and Tally loads only then, but the form inside says **"Oops, page was not found!"**. `https://tally.so/r/aQqJVq` and its embed address both answer HTTP 404 (checked 2026-12-11). Every visitor sees an error page. | **FAIL, needs the owner.** Only the owner's Tally account can fix it: publish the form again, or give a new form id (`TALLY_FORM_ID` in `feedbackForm.ts`). The test is marked as an expected failure and will say "passed unexpectedly" once it is fixed. |
| Hero buttons: scroll, focus, expand | The hero is gone. "Analyze my games" is now the header **Sync** button: with no username it moves focus to the username field. "Play a bot instead" is the menu's **Play vs. Bot**: opens the board. | Pass (desktop, phone, WebKit). |
| Jump nav: anchor offsets with the sticky bar | The jump bar is gone; the **Studio Menu** replaced it. All 5 links (Previously Played Games, Daily Training Sets, Play vs. Bot, Get connected, Studio Lab) open their screen with the heading clear of the top bar. The Play screen is the board alone and has no heading. | Pass; note: Play has no heading. |
| Keyboard: Tab through collapsible card headers (`role=button`), skip link, focus rings | No header acts as a button now (0 found); the cards were replaced by Lab tools. Skip link: first Tab lands on it and Enter goes to `#main-content` on desktop and phone. Focus rings: 70 of 70 stops in `01-accessibility-live-check.md`. | Pass. Safari's engine does not Tab to links by default (press Option+Tab), so the skip link cannot be tested there. |
| #3 status lines not mono | No visible `.status-line` is in a mono font. | Pass. |
| #6 grey text readable (AA) | Up to 40 grey text elements sampled: all 4.5:1 or better against their own background. | Pass. |
| #5 empty states | Click-tested in `05-empty-states-click-test.md` (60 runs, 2 bugs found and fixed). | Pass. |
| 2026-08-29 phone pass: no sideways scroll, 16 px form fields (iOS zoom), board fits | Pixel 7 and iPhone 14 emulation: overflow 0, every text field 16 px or more, board inside the screen. | Pass in emulation. Still owed: a real phone (`plans/chegga-phone-checklist-2026-11-29.md`). |

**What needs the owner:** fix the Tally form (404). Everything else on the list works or no longer exists.
