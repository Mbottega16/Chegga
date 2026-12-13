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

// All twelve pieces of each default set are on the starting board and really load
// (a missing or broken file would show an empty square or a broken-image icon).
const SETS: [string, Record<string, string>, string][] = [
  ["Chegga only", {}, "chegga"],
  ["a Chess.com account", { "chegga-web:last-site": "chesscom" }, "mpchess"],
  ["a Lichess account", { "chegga-web:last-site": "lichess" }, "cburnett"],
];
for (const [name, storage, folder] of SETS) {
  test(`${name}: all 12 ${folder} pieces are on the board and load`, async ({ page }) => {
    await visit(page, storage);
    const imgs = await page.locator("#play-section img.piece-img").evaluateAll((els) =>
      (els as HTMLImageElement[]).map((i) => ({ src: i.getAttribute("src") ?? "", ok: i.complete && i.naturalWidth > 0 })),
    );
    expect(imgs.length, "pieces on the starting board").toBe(32);
    const files = [...new Set(imgs.map((i) => i.src))].sort();
    expect(files.map((f) => f.split("/").pop()), "one picture for each piece and colour").toEqual(
      ["bB", "bK", "bN", "bP", "bQ", "bR", "wB", "wK", "wN", "wP", "wQ", "wR"].map((p) => `${p}.svg`),
    );
    for (const f of files) expect(f, "from the right set").toContain(`/piece/${folder}/`);
    expect(imgs.filter((i) => !i.ok).map((i) => i.src), "pieces that did not load").toEqual([]);
    for (const f of files) {
      const res = await page.request.get(f);
      expect(res.status(), f).toBe(200);
      expect(res.headers()["content-type"], f).toContain("svg");
    }
  });
}
