import { test, expect, type Page } from "@playwright/test";

// Player-model program (P1-P6): Today's 14-day fortnight focus, Studio Lab's
// "Trends over time" tool, review-accuracy parity, and 390px phone targets.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage
    }
  });
});

const openMenu = async (page: Page) => {
  const toggle = page.locator("#studio-nav-toggle");
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
};

const openToday = async (page: Page) => {
  await openMenu(page);
  await page.locator("#studio-nav-list").getByText("Daily Training Sets", { exact: true }).click();
  await expect(page.locator("#today-section")).toBeVisible();
};

const openLab = async (page: Page) => {
  await openMenu(page);
  await page.locator("#studio-nav-list").getByText("Studio Lab", { exact: true }).click();
  await expect(page.locator("#lab-section")).toBeVisible();
};

const loadSampleGames = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await expect(page.locator("#sync-log")).toContainText(/Loaded \d+ sample games/, { timeout: 30_000 });
};

test.describe("player-model program", () => {
  test("fortnight focus on Today starts, survives reload, changes, and drops", async ({ page }) => {
    await page.goto("/");
    await loadSampleGames(page);
    await openToday(page);

    const startBtn = page.locator("#today-output [data-focus-start]");
    await expect(startBtn).toBeVisible();
    await startBtn.click();

    await expect(page.locator("#today-output .today-focus-day")).toHaveText("Day 1 of 14");
    await expect(page.locator("#today-output .today-focus-progress")).toContainText("Not enough games yet");

    // Survives a full page reload.
    await page.reload();
    await openToday(page);
    await expect(page.locator("#today-output .today-focus-day")).toHaveText("Day 1 of 14");

    // Can change to another motif mid-day.
    const select = page.locator("#today-output [data-focus-select]");
    const currentVal = await select.inputValue();
    const otherVal = await select.locator("option").evaluateAll(
      (opts, cur) => (opts.find((o) => (o as HTMLOptionElement).value !== cur) as HTMLOptionElement | undefined)?.value ?? "",
      currentVal,
    );
    expect(otherVal).not.toBe("");
    await select.selectOption(otherVal);
    await expect(page.locator("#today-output [data-focus-active]")).toHaveAttribute("data-focus-active", otherVal);

    // Can drop the focus cleanly.
    await page.locator("#today-output [data-focus-drop]").click();
    await expect(page.locator("#today-output [data-focus-active]")).toHaveCount(0);
    await expect(page.locator("#today-output [data-focus-start]")).toBeVisible();
  });

  test("Trends over time chart and table match the latest game's review accuracy", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    await loadSampleGames(page);
    await openLab(page);

    await page.locator('.lab-tile[data-tool="trends"]').click();
    await expect(page.locator("#trends-section")).toBeVisible();

    const chart = page.locator("#trends-output svg[role='img']");
    await expect(chart).toBeVisible();
    const ariaLabel = await chart.getAttribute("aria-label");
    expect(ariaLabel ?? "").toContain("Accuracy over");

    const rows = page.locator("#trends-output .trends-table tbody tr");
    expect(await rows.count()).toBeGreaterThanOrEqual(3);

    const latestTrendAcc = await page.locator("#trends-output .trends-num[data-trend-latest-acc]").getAttribute("data-trend-latest-acc");
    expect(latestTrendAcc).toMatch(/^\d+\.\d$/);

    await page.locator('#trends-output tr[data-trends-latest="true"] [data-review-game]').click();
    await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".rs-is-you .rs-acc-num")).toHaveText(latestTrendAcc!);
  });

  test("390px phone layout has zero sideways scroll and 44px touch targets on Today and Trends", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await loadSampleGames(page);
    await openToday(page);

    await page.locator("#today-output [data-focus-start]").click();
    await expect(page.locator("#today-output [data-focus-active]")).toBeVisible();

    const todayOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(todayOverflow).toBeLessThanOrEqual(1);

    for (const sel of [
      "#today-output [data-focus-select]",
      "#today-output [data-focus-drop]",
      "#today-output [data-open-trends]",
      "#today-output .today-start-btn",
    ]) {
      const box = await page.locator(sel).first().boundingBox();
      if (box) expect(box.height, `${sel} height`).toBeGreaterThanOrEqual(44);
    }

    await page.locator("#today-output [data-open-trends]").click();
    await expect(page.locator("#trends-section")).toBeVisible();

    const trendsOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(trendsOverflow).toBeLessThanOrEqual(1);

    const reviewBtnBox = await page.locator("#trends-output .trends-review-btn").first().boundingBox();
    expect(reviewBtnBox).not.toBeNull();
    expect(reviewBtnBox!.height).toBeGreaterThanOrEqual(44);
  });
});
