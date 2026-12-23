import { test, expect, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";

// Behaviour added or changed by the design pass: how a review ends, and what
// motion is allowed to run. Uses the built-in sample games.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

async function openSampleReview(page: Page) {
  await page.goto("/");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  const first = page.locator("#recent-list li").first();
  await openDrawer(page, "review");
  await first.click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
}

test("a review ends on a win only when you step into the last move", async ({ page }) => {
  await openSampleReview(page);
  const finish = page.locator("#review-finish");
  // Opening a review lands on the last move; that is not finishing it.
  await expect(page.locator("#review-next")).toBeDisabled();
  await expect(finish).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await expect(finish).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(finish).toHaveText(/^Review complete\. \d+ of your \d+ graded moves (was|were) Good or better\.$/);
  await page.keyboard.press("ArrowLeft");
  await expect(finish).toBeHidden();
});

/** What is animating inside `selector` right now, by name. */
const motionIn = (page: Page, selector: string) =>
  page.evaluate(
    (sel) =>
      document
        .getAnimations()
        .filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest(sel))
        .map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? "script"),
    selector,
  );

test("stepping through a review moves nothing", async ({ page }) => {
  await openSampleReview(page);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Home");
  await page.waitForTimeout(400);
  for (let ply = 0; ply < 24; ply++) {
    await page.keyboard.press("ArrowRight");
    expect(await motionIn(page, "#play-section"), `after step ${ply + 1}`).toEqual([]);
    await expect(page.locator("#juice-confetti")).toHaveCount(0);
  }
});

test("playing a move moves nothing", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#splash")).toHaveCount(0, { timeout: 30_000 });
  const square = (name: string) => page.locator(`#play-board-wrap [data-square="${name}"]`);
  await square("e2").click();
  await square("e4").click();
  await page.mouse.move(0, 0);
  // watch through the bot's reply and the grade it puts on the square
  for (let i = 0; i < 20; i++) {
    expect(await motionIn(page, "#play-board-wrap"), `sample ${i}`).toEqual([]);
    await expect(page.locator("#juice-confetti")).toHaveCount(0);
    await page.waitForTimeout(120);
  }
});

test("a dialog grows from its button, a screen's list arrives once, all under 300ms", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page.locator("#splash")).toHaveCount(0, { timeout: 30_000 });
  const openMenu = async () => {
    if (isMobile) await page.locator("#studio-nav-toggle").click();
  };
  /** Every finite animation's delay plus duration, in ms. */
  const endTimes = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .map((a) => a.effect!.getComputedTiming())
        .filter((t) => t.iterations !== Infinity)
        .map((t) => Number(t.endTime)),
    );

  await openMenu();
  await page.locator('button.studio-nav-link[data-dialog="customize-dialog"]').click();
  const dialog = page.locator("#customize-dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => (el as HTMLElement).style.transformOrigin)).toMatch(/^-?\d+px -?\d+px/);
  expect(Math.max(0, ...(await endTimes()))).toBeLessThan(300);
  await page.keyboard.press("Escape");

  if (isMobile && !(await page.locator('a.studio-nav-link[href="#lab-section"]').isVisible())) await openMenu();
  await page.locator('a.studio-nav-link[href="#lab-section"]').click();
  const lab = page.locator('[data-shell-view="lab"]');
  await expect(lab).toHaveClass(/stagger-once/);
  expect(Math.max(0, ...(await endTimes()))).toBeLessThan(300);
  await expect(lab).not.toHaveClass(/stagger-once/);
});

test("effects are over within 300ms and a key press clears them early", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#splash")).toHaveCount(0, { timeout: 30_000 });
  // ticking "Effects" answers with a small pop
  const tick = () =>
    page.evaluate(() => {
      const box = document.querySelector<HTMLInputElement>("#fx-enabled")!;
      box.checked = true;
      box.dispatchEvent(new Event("change"));
      return !!document.querySelector("#juice-confetti");
    });
  expect(await tick()).toBe(true);
  await expect(page.locator("#juice-confetti")).toHaveCount(0, { timeout: 1000 });
  expect(await tick()).toBe(true);
  await page.keyboard.press("Shift");
  expect(await page.locator("#juice-confetti").count()).toBe(0);
});

test("the Lab shows a status only when it says something", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#splash")).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await page.goto("/#lab-section");
  const statuses = page.locator(".lab-tile-status");
  await expect(statuses.filter({ hasText: /^\d+ positions$/ }).first()).toBeAttached({ timeout: 30_000 });
  const shown = await statuses.evaluateAll((els) =>
    els.filter((el) => (el as HTMLElement).getBoundingClientRect().width > 1).map((el) => el.textContent),
  );
  expect(shown.length).toBeGreaterThan(0);
  expect(shown).not.toContain("Ready");
});
