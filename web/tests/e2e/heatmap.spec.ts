import { test, expect } from "@playwright/test";

// The review's heat map in the running app, with a built-in sample game and the
// real engine: the key under the board, the pawns each move gives up, and
// tapping a shaded square (tasks A1, A2, A4 of the heat map list).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

test("heat map: key, pawns given up, and a tap on a shaded square", async ({ page }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));

  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await page.locator("#recent-list li").first().click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });

  // The key is hidden until the heat map is on.
  const legend = page.locator("#heatmap-legend");
  await expect(legend).toBeHidden();
  await page.keyboard.press("w"); // the worst move: plenty of alternatives to rank
  await page.locator("#review-heatmap-btn").click();
  await expect(page.locator("#review-candidates .candidate-chip").first()).toBeVisible({ timeout: 60_000 });

  // The key lists exactly the grades drawn on the board.
  await expect(legend).toBeVisible();
  const drawn = await page.locator("#play-board-wrap g.hm-move").evaluateAll((els) =>
    [...new Set(els.map((el) => [...el.classList].find((c) => /^hm-(?!move|strong|played|owner|preview|focus)/.test(c))!.slice(3)))].sort(),
  );
  const keyed = await legend.locator(".hm-key").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tier!).sort());
  expect(drawn.length).toBeGreaterThanOrEqual(1);
  expect(keyed).toEqual(drawn);
  await expect(legend.locator(".hm-key i").first()).not.toBeEmpty(); // each key carries its glyph, not only a color

  // Numbers on the board are pawns given up, never a bare color.
  const gaps = await page.locator("#play-board-wrap .hm-gap text").allTextContents();
  expect(gaps.length).toBeGreaterThanOrEqual(1);
  for (const g of gaps) expect(g).toMatch(/^(best|no mate|−\d+\.\d|−M\d+)$/);

  // Tapping a shaded square shows the move that lands there, with its line.
  const shaded = page.locator("#play-board-wrap [data-square]:has(.play-candidate-tint)").first();
  const square = (await shaded.getAttribute("data-square"))!;
  await shaded.click();
  const line = page.locator("#review-candidates .candidate-line");
  await expect(line).toBeVisible();
  await expect(line).toContainText("Engine line:");
  await expect(page.locator('#review-candidates .candidate-chip[aria-pressed="true"]')).toHaveCount(1);
  // The same square again steps through any other move landing there, then clears.
  for (let i = 0; i < 12 && (await line.count()) > 0; i++) await page.locator(`#play-board-wrap [data-square="${square}"]`).click();
  await expect(line).toHaveCount(0);

  // Off again: the key goes away with the heat map.
  await page.locator("#review-heatmap-btn").click();
  await expect(legend).toBeHidden();
  expect(problems, problems.join("\n")).toEqual([]);
});
