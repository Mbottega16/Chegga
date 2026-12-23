import { test, expect, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";

// The achievement banner (juice.ts). On a phone it must not lie over the games
// list or anything else being read: it sits at the top and the page makes room.
// The sample games unlock achievements, which is what raises the banners here.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) <= 600;

test("on a phone the banner makes room instead of covering the games list, then gives it back", async ({ page }) => {
  test.skip(!isPhone(page), "wide screens put the banner at the top of the board column");
  test.setTimeout(120_000);
  await page.goto("/");
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await expect(page.locator("#sync-log")).toContainText(/Loaded \d+ sample games/, { timeout: 30_000 });

  const banner = page.locator(".juice-banner-in").first();
  await expect(banner).toBeVisible({ timeout: 15_000 });
  const box = async () => (await banner.boundingBox())!;

  // The page reserved room for it: the body's top padding reaches the banner's lower edge.
  await expect(page.locator("html")).toHaveClass(/has-banner/);
  await expect
    .poll(async () => page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingTop)))
    .toBeGreaterThanOrEqual(Math.floor((await box()).y + (await box()).height));

  // Scroll the page until the games list ends near the bottom of the screen (where
  // the banner used to sit), whatever the banner does, and check no row is under it.
  await openDrawer(page, "review");
  const items = page.locator("#recent-list li");
  await expect(items.first()).toBeVisible();
  await page.evaluate(() => {
    const list = document.querySelector("#recent-list")!;
    window.scrollTo(0, list.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 10);
  });
  const b = await box();
  const view = page.viewportSize()!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(view.width);
  const rows = await items.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    }),
  );
  const visible = rows.filter((r) => r.bottom > 0 && r.top < view.height);
  expect(visible.length).toBeGreaterThan(0);
  for (const r of visible) {
    const overlap = Math.min(r.bottom, b.y + b.height) - Math.max(r.top, b.y);
    expect(overlap, "a games-list row lies under the banner").toBeLessThanOrEqual(0);
  }

  // When the last banner has gone the room is given back.
  await expect(page.locator("html")).not.toHaveClass(/has-banner/, { timeout: 60_000 });
  await expect(page.locator("#juice-banner-host .juice-banner")).toHaveCount(0);
  await expect
    .poll(async () => page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingTop)))
    .toBe(0);
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--banner-h"))).toBe("");
});
