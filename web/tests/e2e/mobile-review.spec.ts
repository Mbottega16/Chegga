import { test, expect, type Locator, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage
    }
  });
});

async function inViewport(locator: Locator, page: Page, label: string) {
  const vh = page.viewportSize()!.height;
  const box = await locator.boundingBox();
  expect(box, `${label}: missing bounding box`).not.toBeNull();
  expect(box!.y, `${label}: above viewport (${box!.y})`).toBeGreaterThanOrEqual(-1);
  expect(box!.y + box!.height, `${label}: below viewport (${box!.y + box!.height} > ${vh})`).toBeLessThanOrEqual(vh + 1);
}

test("phone review keeps the board, step bar, and caption together without scrolling up and down", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 1040, "split mobile review applies below 1040px");

  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 }).catch(() => {});

  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  const firstGame = page.locator("#recent-list li").first();
  await openDrawer(page, "review");
  await firstGame.click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(300);

  const board = page.locator("#play-board-wrap .play-board");
  const prev = page.locator("#review-prev");
  const next = page.locator("#review-next");
  const play = page.locator("#review-autoplay");
  const caption = page.locator("#review-caption");

  await inViewport(board, page, "board");
  await inViewport(prev, page, "prev button");
  await inViewport(play, page, "autoplay button");
  await inViewport(next, page, "next button");
  await inViewport(caption, page, "move caption");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  const scrollBefore = await page.evaluate(() => window.scrollY);
  const captionBefore = await caption.innerText();

  for (let i = 0; i < 4; i++) {
    await prev.click();
  }
  await next.click();
  await next.click();

  const scrollAfter = await page.evaluate(() => window.scrollY);
  expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThanOrEqual(4);
  expect(await caption.innerText()).not.toEqual(captionBefore);
  await inViewport(board, page, "board after stepping");
  await inViewport(next, page, "next button after stepping");

  // Scroll inside the side panel down to the move list and tap an earlier move:
  // both the board above and the sticky step bar must stay inside the viewport.
  const panelBody = page.locator("#side-panel .side-panel-body");
  await panelBody.evaluate((el) => {
    el.scrollTop = el.scrollHeight / 2;
  });
  const earlyMove = page.locator("#review-moves-host .rml-move").nth(4);
  await earlyMove.scrollIntoViewIfNeeded();
  await earlyMove.click();

  await inViewport(board, page, "board while tapping move list");
  await inViewport(next, page, "sticky next button while scrolled in move list");

  // Open a fresh imported game with a real blunder so "Try this position" (#review-try) is available:
  await page.locator("#tab-games").click();
  await openDrawer(page, "review");
  await page.locator("#import-input").fill("1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 4. d4 Nc6 0-1");
  await page.locator("#import-side").selectOption("white");
  await page.locator("#import-btn").click();
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("w");
  const tryBtn = page.locator("#review-try");
  await expect(tryBtn).toBeVisible();
  await tryBtn.click();
  await expect(page.locator("#try-panel")).toBeVisible();
  await page.waitForTimeout(250);
  await inViewport(board, page, "board in try mode");
  await inViewport(page.locator("#try-status"), page, "try prompt right below board");
  await inViewport(page.locator("#try-done"), page, "try Done button");
});
