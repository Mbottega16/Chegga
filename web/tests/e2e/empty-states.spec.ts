import { test, expect, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";
import { mkdirSync } from "node:fs";
import { LAB_TOOLS } from "../../src/labTools";

// Click-through of every pre-data state a first-time visitor can reach: the
// home screen with no account, and each of the Studio Lab's 19 tools opened
// with no games, then again after "Try the sample games". Nothing here needs
// the network (the sample games ship in the page).
//
// EMPTY_SHOTS=<folder> npx playwright test empty-states --project=desktop
// also saves a picture of each state.

const SHOTS = process.env.EMPTY_SHOTS;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

function watchErrors(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console.error: ${msg.text()}`);
  });
  return problems;
}

async function shot(page: Page, project: string, name: string) {
  if (!SHOTS) return;
  mkdirSync(`${SHOTS}/${project}`, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${project}/${name}.png` });
}

/** Opens an address and waits for the start-up splash to go, as a visitor would. */
async function visit(page: Page, url: string) {
  await page.goto(url);
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("home screen before any data", () => {
  test("waiting states show, their buttons work, and nothing errors or spills sideways", async ({ page }, info) => {
    const problems = watchErrors(page);
    await page.goto("/");
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });

    // The games list says what it is waiting for, and offers the sample games.
    await openDrawer(page, "games");
    await expect(page.locator("#picker-section .empty-state")).toBeVisible();
    await expect(page.locator("#picker-section .picker-demo-cta-btn").first()).toBeVisible();
    // The review stays out of sight until there is a game.
    await expect(page.locator("#review-section")).toBeHidden();
    expect(await overflow(page)).toBeLessThanOrEqual(2);
    await shot(page, info.project.name, "home-empty");

    // Every visible "Sync your games" style button leads to the username field.
    const ctas = page.locator("[data-empty-cta]:visible");
    const count = await ctas.count();
    for (let i = 0; i < count; i++) {
      await page.goto("/");
      await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
      await openDrawer(page, "games");
      const btn = page.locator("[data-empty-cta]:visible").nth(i);
      const label = ((await btn.textContent()) ?? "").trim();
      // The sample-game cards and "Try the sample games" load games instead; tested below.
      if (await btn.evaluate((el) => !!el.closest(".game-slider-card, .picker-demo-cta-btn"))) continue;
      await btn.click();
      await expect(page.locator("#username"), `"${label}" did not lead to the username field`).toBeFocused({ timeout: 5000 });
    }

    // The sample games button fills the list.
    await page.goto("/");
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
    await openDrawer(page, "games");
    await page.locator("#picker-section .picker-demo-cta-btn").first().click();
    await expect(page.locator("#sync-log")).toContainText(/Loaded \d+ sample games/, { timeout: 30_000 });
    await expect(page.locator("#picker-track .picker-card").first()).toBeVisible();
    await shot(page, info.project.name, "home-with-samples");

    expect(problems).toEqual([]);
  });
});

test.describe("Studio Lab tools before any data, then with the sample games", () => {
  for (const tool of LAB_TOOLS) {
    test(`${tool.name} (${tool.needs})`, async ({ page }, info) => {
      const problems = watchErrors(page);
      const open = `/#open=${tool.cardId}`;
      const note = page.locator("#lab-needs-data");
      const card = page.locator(`#${tool.cardId}`);

      await visit(page, open);
      await expect(page.locator("#lab-back")).toBeVisible();
      await page.waitForTimeout(300); // the status pass runs after the first paint

      if (tool.needs === "nothing") {
        await expect(card, "a tool that needs nothing must open with content").toBeVisible();
        await expect(note).toBeHidden();
        expect(((await card.innerText()) ?? "").trim().length).toBeGreaterThan(40);
        await shot(page, info.project.name, `${tool.id}-ready`);
        expect(await overflow(page)).toBeLessThanOrEqual(2);
        expect(problems).toEqual([]);
        return;
      }

      // Nothing synced: the note names the tool, says what it needs, and offers a way forward.
      await expect(note).toBeVisible();
      await expect(note.locator("h2")).toHaveText(tool.name);
      await expect(note.locator("#lab-needs-blurb")).not.toBeEmpty();
      await expect(note.locator("#lab-needs-text")).not.toBeEmpty();
      await expect(card, "the empty tool must not show half-drawn content next to its note").toBeHidden();
      const actions = note.locator("[data-needs-action]:visible");
      expect(await actions.count(), "the note offers no button").toBeGreaterThan(0);
      for (const a of await actions.all()) await expect(a).toBeEnabled();
      expect(await overflow(page)).toBeLessThanOrEqual(2);
      await shot(page, info.project.name, `${tool.id}-empty`);

      // "Connect your account" leads to the username field.
      await note.getByRole("button", { name: "Connect your account" }).click();
      await expect(page.locator("#username")).toBeFocused({ timeout: 5000 });

      // "Try the sample games" fills the tool and the note steps aside.
      await visit(page, open);
      await expect(note).toBeVisible();
      await note.getByRole("button", { name: "Try the sample games" }).click();
      await expect(card, `${tool.name} stayed empty after the sample games`).toBeVisible({ timeout: 30_000 });
      await expect(note).toBeHidden();
      expect(((await card.innerText()) ?? "").trim().length).toBeGreaterThan(40);
      expect(await overflow(page)).toBeLessThanOrEqual(2);
      await shot(page, info.project.name, `${tool.id}-filled`);

      expect(problems).toEqual([]);
    });
  }
});
