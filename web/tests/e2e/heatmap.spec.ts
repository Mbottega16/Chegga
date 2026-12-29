import { test, expect, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";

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
  await openDrawer(page, "review");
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
    [...new Set(els.map((el) => [...el.classList].find((c) => /^hm-(?!move|strong|played|quiet|preview|focus)/.test(c))!.slice(3)))].sort(),
  );
  const keyed = await legend.locator(".hm-key").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tier!).sort());
  expect(drawn.length).toBeGreaterThanOrEqual(1);
  expect(keyed).toEqual(drawn);
  await expect(legend.locator(".hm-key i").first()).not.toBeEmpty(); // each key carries its glyph, not only a color

  // Nothing is written on the board: the numbers live in the list (2026-12-29).
  await expect(page.locator("#play-board-wrap .play-trail-layer text")).toHaveCount(0);
  await expect(page.locator("#review-candidates .cand-eval").first()).toHaveText(/[+−\d#M]/);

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

// The move list is one tab stop (it was 48 in a sample game); arrows move within it.
test("review move list: one tab stop, arrows move through it", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await openDrawer(page, "review");
  await page.locator("#recent-list li").first().click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });

  const moves = page.locator("#review-moves-host button.rml-move"); // not the empty placeholder cells
  expect(await moves.count()).toBeGreaterThan(10);
  await expect(page.locator('#review-moves-host .rml-move[tabindex="0"]')).toHaveCount(1);
  expect(await page.locator('#review-moves-host .rml-move[tabindex="-1"]').count()).toBe((await moves.count()) - 1);

  const current = () => page.locator('#review-moves-host .rml-move[aria-current="step"]').getAttribute("data-review-index", { timeout: 2_000 }).then(Number);
  await page.keyboard.press("Home"); // before the first move: no current move yet
  await page.locator('#review-moves-host .rml-move[tabindex="0"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(current).toBe(0);
  await page.keyboard.press("ArrowRight");
  await expect.poll(current).toBe(1);
  await page.keyboard.press("ArrowDown"); // one full move: two plies
  await expect.poll(current).toBe(3);
  await page.keyboard.press("ArrowUp");
  await expect.poll(current).toBe(1);
  // focus follows the current move, so the next key press still lands in the list
  await expect(page.locator('#review-moves-host .rml-move[tabindex="0"]')).toBeFocused();
});

/** Opens the first sample game at its worst move with the heat map on. */
async function openHeatMap(page: Page) {
  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await openDrawer(page, "review");
  await page.locator("#recent-list li").first().click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("w");
  await page.locator("#review-heatmap-btn").click();
  await expect(page.locator("#play-board-wrap .hm-move:visible").first()).toBeVisible({ timeout: 60_000 });
}

test("the coaching controls show only in Coaching mode", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await openHeatMap(page);
  await expect(page.locator(".hm-coach-bar")).toBeHidden();
  await page.evaluate(() => localStorage.setItem("chegga-web:coach", JSON.stringify({ on: true, clients: [] })));
  await page.reload();
  await openHeatMap(page);
  await expect(page.getByRole("button", { name: "Flag for dossier" })).toBeVisible();
});

// Ten arrows at once buried the one that mattered (owner, 2026-12-20).
test("heat map at rest shows a few arrows; touching a square brings its own", async ({ page }) => {
  test.setTimeout(120_000);
  await openHeatMap(page);
  const wrap = page.locator("#play-board-wrap");
  await page.mouse.move(1, 1);
  await expect.poll(() => wrap.locator("g.hm-move").count(), { timeout: 60_000 }).toBeGreaterThan(5);
  expect(await wrap.locator("g.hm-move:visible").count()).toBeLessThanOrEqual(4); // three pieces and the move played
  await expect(wrap.locator("g.hm-strong")).toHaveCount(1);
  // The strong arrow is the engine's first choice, also when others are graded "best" too.
  const strong = await page.evaluate(() => {
    const g = document.querySelector<SVGElement>("#play-board-wrap g.hm-strong")!;
    const first = document.querySelector<HTMLElement>("#review-candidates .candidate-chip")!;
    return { arrow: g.dataset.from! + g.dataset.to!, first: first.dataset.candidate!.slice(0, 4) };
  });
  expect(strong.arrow).toBe(strong.first);
  await expect(wrap.locator(".play-arrow-layer line")).toHaveCount(0);

  // A move whose arrow waits: its square brings it up. Read in one go, so a late engine answer cannot redraw in between.
  const lifted = await wrap.evaluate((el) => {
    const quiet = el.querySelector<SVGElement>("g.hm-move.hm-quiet")!;
    el.querySelector(`[data-square="${quiet.dataset.to}"]`)!.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    return [...el.querySelectorAll<SVGElement>("g.hm-move.hm-focus")].map((m) => getComputedStyle(m).display);
  });
  expect(lifted.length).toBeGreaterThanOrEqual(1);
  expect(lifted).not.toContain("none");
});
