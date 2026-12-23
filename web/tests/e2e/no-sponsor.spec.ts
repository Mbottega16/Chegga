import { test, expect } from "@playwright/test";
import { openDrawer } from "./drawers";

// The site as it ships: no sponsor, so no slot, no placeholder and no gap.
test("with no sponsor there is no ad box anywhere, review open or not", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Ad space");
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await openDrawer(page, "review");
  await page.locator("#recent-list li").first().click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Ad space");
});
