# Closed-app background sync: database version and config key, 2026-12-11

**The two defects named in the task are already fixed on `main`; this pass proves it in real browsers.**

- `public/sw.js` opens `indexedDB.open("chegga-web")` with **no version number**, so it takes whatever
  version the app made (`db.ts` `DB_VERSION` is 5). If the database does not exist yet it aborts instead
  of creating an empty one.
- The saved account is stored in `syncState` under the two-part key `[username, yearMonth]`
  (`["__bg_sync_config__", "config"]`), in `sw.js` and in `backgroundSync.ts`, with the account in `account`.
  Data export skips that row (`db.ts`, `row.username !== "__bg_sync_config__"`).
- Until now the only proof was `tests/unit/swSync.test.ts`, which runs `sw.js` against a stand-in database.

**Added:** `web/tests/e2e/sw-sync.spec.ts`. It loads the built app, waits for the app's real database
(version read from `db.ts`) and the real worker, sends the worker the message the app sends when someone
connects an account, then reads the row back from the real IndexedDB.

| Run | Result |
|---|---|
| New test, Chromium desktop, Pixel 7 emulation, WebKit (iPhone 14) | 3 of 3 pass |
| `sw.js` put back to `indexedDB.open("chegga-web", 4)` (the old version bug) | **fails** on desktop and WebKit: "sw.js never saved its account row" |
| `sw.js` saving the row without `yearMonth` (a key that does not fit `syncState`) | **fails** on desktop and WebKit, same message |
| `sw.js` restored | identical to `main`; test passes again |
| `npm test` 488 of 488; `npm run build` ok | |

**Still unproven:** the operating system firing a Background Sync or Periodic Sync event while the app is
closed, and the worker's game fetch and saving the games. Neither can be triggered from a test; they need a
real phone (vault `plans/chegga-phone-checklist-2026-11-29.md`). Periodic Background Sync exists only in Chromium
browsers that installed the app; Safari has neither.
