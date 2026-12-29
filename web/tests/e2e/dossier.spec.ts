import { test, expect } from "@playwright/test";

// The Coach Dossier is a page to print. On paper there is only the report, in
// dark ink, whatever the theme on screen.
test("the dossier prints alone, in dark ink", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await expect(page.locator("#dossier-output .dossier-leak")).toHaveCount(3, { timeout: 30_000 });
  await page.goto("/#open=dossier-section");
  await expect(page.locator(".dossier-sheet")).toBeVisible();
  // No example claims that the mistake was also the best move.
  for (const text of await page.locator(".dossier-ex-btn").allInnerTexts()) {
    const [, played, best] = /^\S+ (\S+)[\s\S]*best was (\S+)/.exec(text)!;
    expect(best).not.toBe(played);
  }

  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".dossier-sheet")).toBeVisible();
  for (const chrome of [".shell-nav", ".lab-toolbar", "[data-dossier-print]", "#play-board-wrap"]) {
    await expect(page.locator(chrome).first()).toBeHidden();
  }
  expect(await page.locator(".dossier-student").evaluate((el) => getComputedStyle(el).color)).toBe("rgb(0, 0, 0)");
  expect((await page.locator(".dossier-sheet").boundingBox())!.y).toBeLessThan(40);
});
