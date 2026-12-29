import { test, expect } from "@playwright/test";

// The Coach Dossier is a page to print. On paper there is only the report, in
// dark ink, whatever the theme on screen.
test("the dossier prints alone, in dark ink", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await expect(page.locator("#dossier-output .dossier-leak")).toHaveCount(3, { timeout: 30_000 });
  await page.goto("/#open=dossier-section");
  await expect(page.locator(".dossier-sheet")).toBeVisible();
  // No example claims that the mistake was also the best move.
  for (const text of await page.locator(".dossier-ex-btn").allInnerTexts()) {
    const [, played, best] = /^\S+ (\S+)[\s\S]*best was (\S+)/.exec(text)!;
    expect(best).not.toBe(played);
  }

  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".dossier-sheet")).toBeVisible();
  for (const chrome of [".shell-nav", ".lab-toolbar", "[data-dossier-print]", "#play-board-wrap"]) {
    await expect(page.locator(chrome).first()).toBeHidden();
  }
  expect(await page.locator(".dossier-student").evaluate((el) => getComputedStyle(el).color)).toBe("rgb(0, 0, 0)");
  expect((await page.locator(".dossier-sheet").boundingBox())!.y).toBeLessThan(40);
});

// "Something or nothing?" is built from the player's own stored moves: here six
// missed chances, six chances taken and six calm positions.
test("the lesson counts chances seen and false alarms, and prints on its own", async ({ page }) => {
  test.setTimeout(60_000);
  await page.route(/api\.chess\.com|lichess\.org/, (route) => route.fulfill({ status: 404, body: "{}" }));
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  await page.evaluate(async () => {
    const tools = (window as any).__cheggaDevTools;
    const db = await tools.openDb();
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    await tools.putGame(db, {
      chessComUuid: "lesson-game", username: "pupil", url: "", pgn: "1. e4 e5 *", timeControl: "600", timeClass: "rapid", rules: "chess", rated: true,
      endTime: 1_780_000_000, whiteUsername: "pupil", whiteRating: 1200, blackUsername: "opp", blackRating: 1200,
      whiteResult: "win", blackResult: "resigned", userColor: "white", userResult: "win", analyzed: true,
    });
    const moves = [];
    for (let i = 0; i < 18; i++) {
      const ply = 21 + i * 4;
      const calm = i >= 12;
      const base = { gameId: "lesson-game", sideToMove: "white", fenBefore: fen, san: "a3", uci: "a2a3", classification: "good", gamePhase: "middlegame", centipawnLoss: 5 };
      moves.push({ ...base, ply, evalBeforeCp: 0, evalAfterCp: 0 });
      moves.push({ ...base, ply: ply + 2, evalBeforeCp: calm ? 5 : 250, evalAfterCp: 0, bestMoveSan: calm ? "Bc4" : "Nxe5", bestMoveUci: calm ? "f1c4" : "f3e5", centipawnLoss: i < 6 ? 250 : 5 });
    }
    await tools.putMoveAnalyses(db, moves);
    db.close();
    await tools.refreshProfileForUsername("pupil");
  });
  await page.goto("/#open=dossier-section");
  await expect(page.locator(".dossier-sheet")).toContainText("Opponents slipped 12 times. This player used 6 of those chances (50%).");

  await page.getByRole("button", { name: "Start the lesson" }).click();
  for (let i = 1; i <= 8; i++) {
    await expect(page.locator("#lesson-body")).toContainText(`Position ${i} of 8`);
    await page.getByRole("button", { name: "Something is there" }).click();
    await expect(page.locator("#lesson-body [role=status]")).toContainText(/Right|False alarm/);
    await page.locator("[data-lesson-next]").click();
  }
  await expect(page.locator("#lesson-body")).toContainText("4 of 4 chances seen, 4 false alarms");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".lesson-log")).toContainText("4 of 4 chances seen");

  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".worksheet")).toBeHidden(); // the report prints without it
  await page.evaluate(() => (document.body.dataset.print = "lesson"));
  await expect(page.locator(".worksheet-grid li")).toHaveCount(8);
  await expect(page.locator(".worksheet")).toBeVisible();
  await expect(page.locator(".dossier-sheet")).toBeHidden();
});
