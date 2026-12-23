import { test, expect } from "@playwright/test";
import { openDrawer } from "./drawers";

// The review's five export actions live in one Share menu (owner, 2026-12-07).
test("the Share menu opens, lists the five actions, and closes", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => {}, write: async () => {} },
    });
  });
  test.setTimeout(60_000);
  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await openDrawer(page, "review");
  await page.locator("#recent-list li").first().click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });

  const share = page.locator("#review-share-btn");
  const list = page.locator("#review-share-list");
  await expect(share).toBeVisible();
  await expect(list).toBeHidden();
  // the five actions are no longer loose buttons on the panel
  await expect(page.locator("#review-share-card-btn")).toBeHidden();

  await share.click();
  await expect(share).toHaveAttribute("aria-expanded", "true");
  await expect(list.locator("button")).toHaveText([/Copy link/, /Export card image/, /Copy summary/, /Copy PGN/, /Download \.pgn/]);
  await expect(list.locator("button").first()).toBeFocused();

  // arrow keys move, Escape closes and puts focus back on Share
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#review-share-card-btn")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(share).toBeFocused();
  await expect(share).toHaveAttribute("aria-expanded", "false");

  // choosing an action runs it and closes the menu
  await share.click();
  await page.locator("#review-copy-pgn-btn").click();
  await expect(list).toBeHidden();
  await expect(page.locator("#review-export-status")).toBeVisible();

  // a click elsewhere closes it
  await share.click();
  await expect(list).toBeVisible();
  await page.locator("#review-panel h2, #review-panel h3").first().click({ force: true });
  await expect(list).toBeHidden();

  // the list fits on screen
  await share.click();
  const box = (await list.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
});
