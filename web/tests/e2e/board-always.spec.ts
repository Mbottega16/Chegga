import { test, expect, type Page } from "@playwright/test";

// House rule (owner, 2026-12-11): a chess board is always on the main screen.
// On a laptop or larger window it sits beside every screen: the games list, Daily
// Training, Play vs. Bot, Get connected, the Studio Lab and each Lab tool.
// (Phones are one column; see the note in docs/task-notes-2026-12-11.)

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

async function boardOnScreen(page: Page, where: string) {
  const vh = page.viewportSize()!.height;
  const box = await page.locator("#play-board-wrap .play-board").boundingBox();
  expect(box, `${where}: no board`).not.toBeNull();
  expect(box!.width, `${where}: board too small`).toBeGreaterThan(300);
  expect(box!.y, `${where}: board is above the window`).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height, `${where}: board runs below the window`).toBeLessThanOrEqual(vh + 1);
}

for (const [width, height] of [[1366, 768], [1920, 1080]]) {
  test(`a board is on screen on every menu screen and board tool at ${width}x${height}`, async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) <= 1040, "phones are one column");
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
    await boardOnScreen(page, "home");
    const hrefs = await page.locator("#studio-nav-list a[href^='#']:not([hidden])").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    for (const href of hrefs) {
      await page.locator(`#studio-nav-list a[href="${href}"]`).click();
      await page.waitForTimeout(400);
      await boardOnScreen(page, href);
    }
    const openTool = async (card: string) => {
      await page.goto(`/#open=${card}`);
      await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 }).catch(() => {});
      await page.waitForTimeout(400);
    };
    await openTool("lichess-puzzle-section");
    await boardOnScreen(page, "Lab tool lichess-puzzle-section");
    // Reports use the full width instead (2026-12-29).
    for (const card of ["dossier-section", "motifs-section", "achievements-section"]) {
      await openTool(card);
      await expect(page.locator("#play-board-wrap .play-board")).toBeHidden();
    }
  });
}
