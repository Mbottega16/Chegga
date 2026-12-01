import { test, expect, type Page } from "@playwright/test";

// Behaviour added or changed by the design pass: how a review ends, and what
// motion is allowed to run. Uses the built-in sample games.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

async function openSampleReview(page: Page) {
  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  const first = page.locator("#recent-list li").first();
  await first.click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
}

test("a review ends on a win only when you step into the last move", async ({ page }) => {
  await openSampleReview(page);
  const finish = page.locator("#review-finish");
  // Opening a review lands on the last move; that is not finishing it.
  await expect(page.locator("#review-next")).toBeDisabled();
  await expect(finish).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await expect(finish).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(finish).toHaveText(/^Review complete\. \d+ of your \d+ graded moves (was|were) Good or better\.$/);
  await page.keyboard.press("ArrowLeft");
  await expect(finish).toBeHidden();
});
