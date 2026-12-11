import { test, expect, type Page } from "@playwright/test";

// The ad space (adSlot.ts, ads.css): the left menu on wide screens, the end of
// the review on narrow ones. It never covers the board or the menu buttons,
// and a folded slot holds nothing.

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
  await expect(body).toContainText("Ad space");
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
  await expect(rail(page).locator(".ad-slot-body")).toContainText("Ad space");
});

test("narrow screens: the slot comes at the end of the review, not in the menu", async ({ page }) => {
  test.skip(isWide(page), "the review slot is for narrow screens");
  await page.goto("/");
  await page.locator(".picker-demo-cta-btn").first().click();
  await expect(page.locator("#demo-banner")).toBeVisible();
  await page.locator("#picker-track .picker-card").first().click();
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 60000 });
  const slot = page.locator(".ad-slot-panel");
  await slot.scrollIntoViewIfNeeded();
  await expect(slot.locator(".ad-slot-body")).toContainText("Ad space");
  await expect(rail(page)).toBeHidden();
  // Below the review's own controls, never between the board and them.
  const tools = (await page.locator("#review-panel .review-tools").boundingBox())!;
  expect((await slot.boundingBox())!.y).toBeGreaterThanOrEqual(tools.y + tools.height - 1);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

test("wide screens: a second slot sits at the bottom of the right panel, under the moves and the review buttons", async ({ page }) => {
  test.skip(!isWide(page), "the menu slot is for wide screens");
  for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
    await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
    await page.locator("#recent-list li").first().click({ timeout: 30_000 });
    await expect(page.locator("#review-panel")).toBeVisible({ timeout: 60_000 });
    const board = (await page.locator("#play-board-wrap .play-board").boundingBox())!;
    const slot = page.locator(".ad-slot-panel");
    await slot.scrollIntoViewIfNeeded();
    await expect(slot).toBeVisible();
    await expect(slot.locator(".ad-slot-label")).toHaveText("Sponsored");
    await expect(slot.locator(".ad-slot-body")).toContainText("Ad space");
    const box = (await slot.boundingBox())!;
    // In the right panel (right of the board), under the moves list and the review buttons, inside the window.
    expect(box.x, `${width}px: the slot is not in the right panel`).toBeGreaterThanOrEqual(board.x + board.width);
    const moves = (await page.locator("#review-moves-host").boundingBox())!;
    const tools = (await page.locator("#review-panel .review-tools").boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(moves.y + moves.height - 1);
    expect(box.y).toBeGreaterThanOrEqual(tools.y + tools.height - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    expect((await slot.locator(".ad-slot-body").boundingBox())!.height).toBeGreaterThanOrEqual(100);
    // The menu slot stays, the page does not scroll sideways, and one fold button empties both.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await slot.locator(".ad-slot-fold").click();
    await expect(slot.locator(".ad-slot-body")).toBeEmpty();
    await expect(rail(page).locator(".ad-slot-body")).toBeEmpty();
    await slot.locator(".ad-slot-fold").click();
    await expect(slot.locator(".ad-slot-body")).toContainText("Ad space");
  }
});
