import { test, expect } from "@playwright/test";
import { openDrawer } from "./drawers";

// In the running app, with the built-in sample games: the share card and the
// copied summary print the same accuracy as the review screen.
test("every sample game shows one accuracy in the review, share card and summary", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
    // record what is drawn on the card and what is copied as text
    const w = window as unknown as { drawn: string[]; copied: string };
    w.drawn = [];
    w.copied = "";
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      w.drawn.push(String(args[0]));
      return fillText.apply(this, args);
    };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (t: string) => void (w.copied = t), write: async () => {} },
    });
  });
  test.setTimeout(90_000);
  const games = page.locator("#recent-list li");
  for (let i = 0; i < 5; i++) {
    // a fresh page per game: the list is out of view once a review is open
    await page.goto("/");
    await page.waitForTimeout(800);
    await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
    await openDrawer(page, "review");
    await games.nth(i).click({ timeout: 30_000 });
    await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
    const number = page.locator(".rs-is-you .rs-acc-num");
    await expect(number).toHaveText(/^\d+\.\d$/);
    const shown = (await number.textContent())!;

    await page.locator("#review-share-btn").click();
    await page.locator("#review-share-card-btn").click();
    await expect.poll(() => page.evaluate(() => (window as any).drawn as string[])).toContain(`${shown}%`);
    await page.locator("#review-share-btn").click();
    await page.locator("#review-share-summary-btn").click();
    await expect.poll(() => page.evaluate(() => String((window as any).copied))).toContain(`Accuracy: ${shown}% `);
    console.log(`sample ${i + 1}: review ${shown}, card and summary match`);
  }
});

// Insights' "average accuracy" is built from the review screen's own scores. The
// list shows the ten latest games and only some are analyzed, so this reads the
// scores of those it can open and checks the Insights number sits among them.
// (Until 2026-12-09 it used a centipawn formula and read 58.7 against 70 to 86.)
test("the Insights average accuracy sits among the sample games' review scores", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
  const games = page.locator("#recent-list li");
  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await expect(games.first()).toBeAttached({ timeout: 30_000 });
  const lead = page.locator("#insights-output .insight-lead");
  await expect(lead).toContainText(/across \d+ analyzed games/, { timeout: 30_000 });
  const insights = Number(await lead.locator(".insight-num").evaluate((el) => el.textContent));
  expect(insights).toBeLessThanOrEqual(100);

  // which of the listed games are already analyzed (the list runs newest first)
  const analyzed = await page.evaluate(
    () =>
      new Promise<boolean[]>((resolve) => {
        const open = indexedDB.open("chegga-web");
        open.onsuccess = () => {
          const all = open.result.transaction("games").objectStore("games").getAll();
          all.onsuccess = () => resolve((all.result as { endTime: number; analyzed: boolean }[]).sort((a, b) => b.endTime - a.endTime).map((g) => g.analyzed));
        };
      }),
  );
  const scores: number[] = [];
  for (let i = 0; i < Math.min(analyzed.length, await games.count()); i++) {
    if (!analyzed[i]) continue;
    await page.goto("/");
    await page.waitForTimeout(800);
    await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
    await openDrawer(page, "review");
    await games.nth(i).click({ timeout: 30_000 });
    await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
    const number = page.locator(".rs-is-you .rs-acc-num");
    await expect(number).toHaveText(/^\d+\.\d$/);
    scores.push(Number(await number.textContent()));
  }
  expect(scores.length).toBeGreaterThanOrEqual(3);
  console.log(`Insights ${insights}, review scores ${scores.join(" ")}`);
  expect(insights).toBeGreaterThanOrEqual(Math.min(...scores) - 2);
  expect(insights).toBeLessThanOrEqual(Math.max(...scores) + 2);
});
