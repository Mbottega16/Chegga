import { test, expect } from "@playwright/test";

// The footer's credits and the two plain pages (privacy.html, terms.html).

test("the footer credits Stockfish and links the licence and both pages", async ({ page, request }) => {
  await page.goto("/");
  const footer = page.locator(".site-footer");
  await expect(footer).toContainText("Engine: Stockfish (GPLv3)");
  await expect(footer.getByRole("link", { name: "Stockfish", exact: true })).toHaveAttribute("href", "https://github.com/official-stockfish/Stockfish");
  const licence = await request.get((await footer.getByRole("link", { name: "GPLv3", exact: true }).first().getAttribute("href"))!);
  expect(await licence.text()).toContain("GNU GENERAL PUBLIC LICENSE");
  for (const [name, href] of [["Privacy", "/privacy.html"], ["Terms", "/terms.html"]]) {
    await expect(footer.getByRole("link", { name })).toHaveAttribute("href", href);
  }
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
