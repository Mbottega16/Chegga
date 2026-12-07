import { test, expect, type Page } from "@playwright/test";

// Three looks, so you can tell which state you're in (owner, 2026-12-07):
// Chegga only, a connected Chess.com account, a connected Lichess account.
// A choice in Customize wins over all three.
const pieceSrc = (page: Page) => page.locator("#play-section img.piece-img").first().getAttribute("src");
const squares = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return [s.getPropertyValue("--board-square-light").trim(), s.getPropertyValue("--board-square-dark").trim()];
  });

async function visit(page: Page, storage: Record<string, string>) {
  await page.addInitScript((items) => {
    if (sessionStorage.getItem("seeded")) return; // seed once; later reloads keep what the app wrote
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("chegga-web:tutorial", "done");
    for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
  }, storage);
  await page.goto("/");
  await expect(page.locator("#splash")).toHaveCount(0, { timeout: 30_000 });
}

test("Chegga only: Chegga's pieces on the Harbor board", async ({ page }) => {
  await visit(page, {});
  expect(await pieceSrc(page)).toContain("/piece/chegga/");
  expect(await squares(page)).toEqual(["#d7e3ea", "#3f6a83"]);
});

test("a Chess.com account: mpchess on the green board", async ({ page }) => {
  await visit(page, { "chegga-web:last-site": "chesscom" });
  expect(await pieceSrc(page)).toContain("/piece/mpchess/");
  expect(await squares(page)).toEqual(["#e6e9c6", "#6e9150"]);
});

test("a Lichess account: Cburnett on brown; a Customize choice wins and survives a reload", async ({ page }) => {
  await visit(page, { "chegga-web:last-site": "lichess" });
  expect(await pieceSrc(page)).toContain("/piece/cburnett/");
  expect(await squares(page)).toEqual(["#f0d9b5", "#b58863"]);

  await page.locator("#piece-set").selectOption("merida", { force: true });
  await page.locator("#board-theme").selectOption("slate", { force: true });
  await page.reload();
  await expect(page.locator("#splash")).toHaveCount(0, { timeout: 30_000 });
  expect(await pieceSrc(page)).toContain("/piece/merida/");
  expect(await squares(page)).toEqual(["#252c3a", "#18181a"]);
  await expect(page.locator("#piece-set")).toHaveValue("merida");

  await page.locator("#piece-set").selectOption("auto", { force: true });
  await page.locator("#board-theme").selectOption("auto", { force: true });
  await expect.poll(() => pieceSrc(page)).toContain("/piece/cburnett/");
  expect(await squares(page)).toEqual(["#f0d9b5", "#b58863"]);
});
