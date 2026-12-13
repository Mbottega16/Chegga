import { test, expect } from "@playwright/test";

// What a visitor sees when something breaks (errorOverlay.ts, errorLog.ts).
// This runs against the production build, so the dev overlay must not appear.

const SECRET = "secretInternalDetail";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
});

const logged = (page: import("@playwright/test").Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("chegga-web:errors") ?? "[]") as Array<{ at: string; detail: string }>);

test("an unhandled error shows one calm line, no internals, and is kept for later", async ({ page }) => {
  await page.evaluate((secret) => {
    window.dispatchEvent(new ErrorEvent("error", { message: secret, filename: `/assets/${secret}.js`, lineno: 7 }));
    void Promise.reject(new TypeError(secret));
  }, SECRET);
  const note = page.locator("#chegga-error-note");
  await expect(note).toContainText("Something went wrong — reload the page");
  await expect.poll(async () => (await logged(page)).length).toBe(2);
  await expect(note).toHaveCount(1);
  await expect(page.locator("#chegga-error-overlay")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(SECRET);
  const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(width).toBeLessThanOrEqual(1);
  await note.getByRole("button", { name: "Dismiss" }).click();
  await expect(note).toHaveCount(0);
});

test("harmless browser noise is logged but not announced", async ({ page }) => {
  await page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent("error", { message: "ResizeObserver loop completed with undelivered notifications." }));
  });
  await expect.poll(async () => (await logged(page)).length).toBe(1);
  await expect(page.locator("#chegga-error-note")).toHaveCount(0);
});

test("the log stops at 20 entries", async ({ page }) => {
  await page.evaluate(() => {
    for (let i = 0; i < 30; i++) window.dispatchEvent(new ErrorEvent("error", { message: `e${i}` }));
  });
  const list = await logged(page);
  expect(list).toHaveLength(20);
  expect(list[19].detail).toContain("e29");
});
