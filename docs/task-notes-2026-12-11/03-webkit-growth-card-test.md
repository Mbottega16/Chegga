# WebKit demo growth-card test (`smoke.spec.ts:119`), 2026-12-11

**Result: it does not fail any more, and it did not fail on the Mac when the old commit was re-run. No code changed.**

The test is "bundled demo dataset: every growth card renders real content, with no errors". It is at
line 125 now; line 119 is its place in the PC run logged on 2026-11-25 (`6ec73bd`, a PC-only hash; the
same change on the Mac is `0af4d07`, where the test is at line 118).

| Run (Mac, WebKit = Playwright's iPhone 14 project) | Result |
|---|---|
| Current code, test alone on webkit, desktop and mobile | 3 of 3 pass |
| Current code, webkit only, 15 repeats, 2 workers | 15 of 15 pass |
| Current code, whole `smoke.spec.ts` on webkit, 2 workers | 10 of 10 pass |
| Current code, whole file, 4 workers, 3 repeats (memory pressure) | 30 of 30 pass |
| Old commit `0af4d07`, the growth-card test, webkit | pass |
| Old commit `0af4d07`, whole file, 4 workers, 3 repeats | 27 pass, **3 fail: a different test**, "the connect form is simplified and reachable by keyboard" (`toBeFocused` on the username field, line 51). The growth-card test passed all 3 repeats. |

What this says:
- The logged failure cannot be reproduced on the Mac, at the old commit or now. The growth-card test is not
  broken, and there is nothing in the app or the test to fix.
- The log entry itself listed "WebKit memory flakes at 2 workers" in the same line, and `playwright.config.ts`
  says WebKit browser processes are killed mid-test on a small machine. The PC has 7.9 GB of RAM. That is the most
  likely cause, but it is **not proven**: it needs a run on the PC.
- Under load the old commit failed a keyboard-focus test that passes on current code, so the focus-timing
  problem at that time has since been fixed or hidden by later layout changes (not investigated further).

If it shows up again on the PC: run `npx playwright test tests/e2e/smoke.spec.ts -g "growth card" --project=webkit --workers=1`.
One worker passing while two fail would confirm memory pressure.
