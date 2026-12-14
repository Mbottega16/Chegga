import { test, expect } from "@playwright/test";

// The footer's credits and the two plain pages (privacy.html, terms.html).

const OFFICIAL = "https://github.com/official-stockfish/Stockfish";

test("the front page credits Stockfish and links the licence and both pages", async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  const line = page.locator(".panel-legal");
  await line.scrollIntoViewIfNeeded();
  await expect(line).toBeVisible();
  await expect(line).toContainText("Engine: Stockfish (GPLv3)");
  await expect(line.getByRole("link", { name: "Stockfish", exact: true })).toHaveAttribute("href", OFFICIAL);
  const licence = await request.get((await line.getByRole("link", { name: "GPLv3" }).getAttribute("href"))!);
  expect(await licence.text()).toContain("GNU GENERAL PUBLIC LICENSE");
  await expect(line.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms.html");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await line.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy\.html$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy");
});

test("the Studio Lab footer carries the same credit and links", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await page.goto("/#lab-section");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  const footer = page.locator(".site-footer");
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toContainText("Engine: Stockfish (GPLv3)");
  await expect(footer.getByRole("link", { name: "Stockfish", exact: true })).toHaveAttribute("href", OFFICIAL);
  for (const name of ["Privacy", "Terms"]) await expect(footer.getByRole("link", { name })).toBeVisible();
});

for (const [path, heading] of [["/privacy.html", "Privacy"], ["/terms.html", "Terms"]]) {
  test(`${heading} page renders, fits the screen and leads back`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await expect(page.getByRole("link", { name: "Back to Chegga" })).toHaveAttribute("href", "/");
    expect(errors).toEqual([]);
  });
}
