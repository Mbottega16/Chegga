import { test, expect } from "@playwright/test";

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
