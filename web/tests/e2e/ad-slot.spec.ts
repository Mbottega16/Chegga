import { test, expect, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";

// The ad space (adSlot.ts, ads.css): the left menu on wide screens, the end of
// the review on narrow ones. It never covers the board or the menu buttons,
// and a folded slot holds nothing. These run against the build with a dummy
// sponsor; no-sponsor.spec.ts checks the real one.
test.skip(!!process.env.SMOKE_URL, "needs the local build with a test sponsor");
test.use({ baseURL: "http://localhost:5176" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) > 1040;
const rail = (page: Page) => page.locator(".ad-slot-rail");
const markConnected = (page: Page) =>
  page.evaluate(() => document.querySelector("#sync-section")?.setAttribute("data-connected", ""));

test("wide screens: the menu slot sits between Get connected and the buttons, clear of both", async ({ page }) => {
  test.skip(!isWide(page), "the menu slot is for wide screens");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await markConnected(page);
  const body = rail(page).locator(".ad-slot-body");
  await expect(body).toBeVisible();
  await expect(body).toContainText("Test sponsor");
  const slot = (await rail(page).boundingBox())!;
  const sync = (await page.locator("#sync-section").boundingBox())!;
  const actions = (await page.locator(".shell-nav .header-actions").boundingBox())!;
  expect(slot.y).toBeGreaterThanOrEqual(sync.y + sync.height - 1);
  expect(slot.y + slot.height).toBeLessThanOrEqual(actions.y + 1);
  expect((await body.boundingBox())!.height).toBeGreaterThanOrEqual(150);
  await expect(page.locator(".ad-slot-panel")).toBeHidden();
});

test("wide screens: with the connect form open on a short laptop, the slot shows nothing rather than a sliver", async ({ page }) => {
  test.skip(!isWide(page), "the menu slot is for wide screens");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(page.locator("#sync-form")).toBeVisible();
  await expect(rail(page).locator(".ad-slot-body")).toBeHidden();
  await expect(rail(page).locator(".ad-slot-head")).toBeHidden();
});

test("the board keeps its size with the ad space on screen", async ({ page }) => {
  test.skip(!isWide(page), "the menu slot is for wide screens");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const before = (await page.locator("#play-board-wrap .play-board").boundingBox())!;
  await markConnected(page);
  await expect(rail(page).locator(".ad-slot-body")).toBeVisible();
  const after = (await page.locator("#play-board-wrap .play-board").boundingBox())!;
  expect(Math.round(after.width)).toBe(Math.round(before.width));
  const extra = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(extra).toBeLessThanOrEqual(1);
});

test("folding empties the slot, and the choice is remembered", async ({ page }) => {
  test.skip(!isWide(page), "the menu slot is for wide screens");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  const fold = rail(page).locator(".ad-slot-fold");
  await expect(fold).toHaveAttribute("aria-expanded", "true");
  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(rail(page).locator(".ad-slot-body")).toBeEmpty();
  await page.reload();
  await expect(rail(page).locator(".ad-slot-fold")).toHaveAttribute("aria-expanded", "false");
  await expect(rail(page).locator(".ad-slot-body")).toBeEmpty();
  await rail(page).locator(".ad-slot-fold").click();
  await expect(rail(page).locator(".ad-slot-body")).toContainText("Test sponsor");
});

test("narrow screens: the slot comes at the end of the review, not in the menu", async ({ page }) => {
  test.skip(isWide(page), "the review slot is for narrow screens");
  await page.goto("/");
  await openDrawer(page, "games");
  await page.locator(".picker-demo-cta-btn").first().click();
  await expect(page.locator("#demo-banner")).toBeVisible();
  await page.locator("#picker-track .picker-card").first().click();
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 60000 });
  const slot = page.locator(".ad-slot-panel");
  await slot.scrollIntoViewIfNeeded();
  await expect(slot.locator(".ad-slot-body")).toContainText("Test sponsor");
  await expect(rail(page)).toBeHidden();
  await expect(page.locator(".ad-slot-dock")).toBeHidden();
  // Below the review's own controls, never between the board and them.
  const tools = (await page.locator("#review-panel .review-tools").boundingBox())!;
  expect((await slot.boundingBox())!.y).toBeGreaterThanOrEqual(tools.y + tools.height - 1);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

test("wide screens: a second slot is pinned at the foot of the right panel, always on screen", async ({ page }) => {
  test.skip(!isWide(page), "the dock slot is for wide screens");
  for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
    const dock = page.locator(".ad-slot-dock");
    const column = page.locator(".studio-right-column");
    const inView = async () => {
      // With sample games loaded a banner sits above the app and the page scrolls by its height.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(300);
      const box = (await dock.boundingBox())!;
      const col = (await column.boundingBox())!;
      expect(box.y, `${width}x${height}: dock starts inside the window`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${width}x${height}: dock ends inside the window`).toBeLessThanOrEqual(height + 1);
      expect(box.y + box.height, "dock is at the foot of the column").toBeGreaterThanOrEqual(col.y + col.height - 14);
      expect(box.x, "dock is in the right column, clear of the board").toBeGreaterThan((await page.locator("#play-board-wrap").boundingBox())!.x + 100);
      return box;
    };
    // On the Games tab, with no review open.
    await expect(dock).toBeVisible();
    await expect(dock.locator(".ad-slot-label")).toHaveText("Sponsored");
    await expect(dock.locator(".ad-slot-body")).toContainText("Test sponsor");
    expect((await dock.locator(".ad-slot-body").boundingBox())!.height).toBeGreaterThanOrEqual(100);
    await inView();
    // With a review open, scrolled to the end of the panel: the dock has not moved, and the panel above it is not covered.
    await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
    await openDrawer(page, "review");
    await page.locator("#recent-list li").first().click({ timeout: 30_000 });
    await expect(page.locator("#review-panel")).toBeVisible({ timeout: 60_000 });
    const before = await inView();
    await page.locator(".side-panel-body").evaluate((el) => (el.scrollTop = el.scrollHeight));
    const after = await inView();
    expect(Math.round(after.y)).toBe(Math.round(before.y));
    const body = (await page.locator(".side-panel-body").boundingBox())!;
    expect(body.y + body.height).toBeLessThanOrEqual(after.y + 1);
    // The in-review slot is for narrow screens only, so there are never two in the panel.
    await expect(page.locator(".ad-slot-panel")).toBeHidden();
    // The board is not squeezed, the page does not scroll sideways, and one fold button empties all of them.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await dock.locator(".ad-slot-fold").click();
    await expect(dock.locator(".ad-slot-body")).toBeEmpty();
    await expect(rail(page).locator(".ad-slot-body")).toBeEmpty();
    await dock.locator(".ad-slot-fold").click();
    await expect(dock.locator(".ad-slot-body")).toContainText("Test sponsor");
  }
});

test("wide screens: the dock slot gives way on a short window and when the side panel is collapsed", async ({ page }) => {
  test.skip(!isWide(page), "the dock slot is for wide screens");
  await page.setViewportSize({ width: 1366, height: 700 });
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  await expect(page.locator(".ad-slot-dock")).toBeHidden();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator(".ad-slot-dock")).toBeVisible();
  await page.locator("#side-panel-toggle").click();
  await expect(page.locator(".ad-slot-dock")).toBeHidden();
});
