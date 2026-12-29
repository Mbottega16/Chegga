import { test, expect, type Page } from "@playwright/test";

// The first screen: name an account, get your games. Chess.com and
// Lichess are stubbed, so nothing depends on the network.

const PGN = "1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 5. e4 e5 6. Qh5 Nc6 7. Qxe5+ Nxe5 8. d4 Nc6 0-1";

function chessComMonth(pgn: string) {
  return {
    games: [
      {
        uuid: "tut-game-1",
        url: "https://www.chess.com/game/live/1",
        pgn,
        time_control: "600",
        time_class: "rapid",
        rules: "chess",
        rated: true,
        end_time: 1_780_000_000,
        eco: "https://www.chess.com/openings/Kings-Pawn-Game",
        white: { username: "tester", rating: 1200, result: "resigned" },
        black: { username: "rival", rating: 1250, result: "win" },
      },
    ],
  };
}

async function stubChessCom(page: Page, pgn: string) {
  await page.route("https://api.chess.com/**", (route) => {
    const url = route.request().url();
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (url.includes("/nobody/")) return json({ code: 0, message: "not found" }, 404);
    if (url.endsWith("/games/archives")) return json({ archives: ["https://api.chess.com/pub/player/tester/games/2026/09"] });
    return json(chessComMonth(pgn));
  });
}

async function stubLichess(page: Page, pgn: string) {
  await page.route("https://lichess.org/api/games/user/**", (route) => {
    const game = {
      id: "tutlich1",
      rated: true,
      variant: "standard",
      speed: "rapid",
      createdAt: 1_780_000_000_000,
      lastMoveAt: 1_780_000_300_000,
      status: "resign",
      players: {
        white: { user: { name: "tester", id: "tester" }, rating: 1200 },
        black: { user: { name: "rival", id: "rival" }, rating: 1250 },
      },
      winner: "black",
      opening: { eco: "C20", name: "King's Pawn Game" },
      pgn: `[White "tester"]\n[Black "rival"]\n[TimeControl "600+0"]\n\n${pgn}`,
    };
    return route.fulfill({ status: 200, contentType: "application/x-ndjson", body: JSON.stringify(game) + "\n" });
  });
}

const username = (page: Page) => page.locator("#onb-user");

test.describe("first screen", () => {
  test("Chess.com: a username loads the games and lands on the normal page", async ({ page }) => {
    await stubChessCom(page, PGN);
    await page.goto("/");
    await username(page).fill("tester");
    await page.getByRole("button", { name: "Get my games" }).click();
    await expect(page.locator("#onboarding")).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator("#main-content")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("chegga-web:tutorial"))).toBe("done");
  });

  test("Lichess: a username loads the games too", async ({ page }) => {
    await stubLichess(page, PGN);
    await page.goto("/");
    await page.getByRole("radio", { name: "Lichess" }).check();
    await username(page).fill("tester");
    await page.getByRole("button", { name: "Get my games" }).click();
    await expect(page.locator("#onboarding")).toHaveCount(0, { timeout: 30_000 });
    expect(await page.evaluate(() => localStorage.getItem("chegga-web:last-site"))).toBe("lichess");
  });

  test("it asks one thing only, and the start-up screen says the app is free and private", async ({ page }) => {
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.locator("#splash-message")).toHaveText("Free, with no password. Your games stay on this device.");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("textbox")).toHaveCount(1);
    await expect(dialog.getByRole("button")).toHaveText(["Get my games", "Use sample games", "Skip"]);
    await expect(dialog).not.toContainText(/coach/i);
  });

  test("an unknown username says so and stays on the first screen", async ({ page }) => {
    await stubChessCom(page, PGN);
    await page.goto("/");
    await username(page).fill("nobody");
    await page.getByRole("button", { name: "Get my games" }).click();
    await expect(page.locator("#onb-err")).toContainText('no account named "nobody"', { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Get my games" })).toBeEnabled();
  });

  test("a username with a space is refused before any request", async ({ page }) => {
    await page.goto("/");
    await username(page).fill("two words");
    await page.getByRole("button", { name: "Get my games" }).click();
    await expect(page.locator("#onb-err")).toContainText("letters, numbers");
  });

  test("the username field and its button are on screen without scrolling", async ({ page }) => {
    await page.goto("/");
    await expect(username(page)).toBeInViewport();
    await expect(page.getByRole("button", { name: "Get my games" })).toBeInViewport();
  });

  test("no account: the sample games load", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Use sample games" }).click();
    await expect(page.locator("#onboarding")).toHaveCount(0);
    await expect(page.locator("#sync-log")).toContainText(/sample games/i, { timeout: 30_000 });
  });

  test("skipping closes it at once and it is not shown again", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.locator("#onboarding")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("chegga-web:tutorial"))).toBe("skipped");
    await page.reload();
    await expect(page.locator("#main-content")).toBeVisible();
    await expect(page.locator("#onboarding")).toHaveCount(0);
  });

  test("Escape skips it too", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#onboarding")).toHaveCount(0);
  });

  test("the page behind the dialog cannot be reached while it is open", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await page.locator("#app").getAttribute("inert")).not.toBeNull();
    await page.getByRole("button", { name: "Skip" }).click();
    expect(await page.locator("#app").getAttribute("inert")).toBeNull();
  });

  test("a returning visitor does not see it, and ?tutorial=1 brings it back", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("chegga-web:last-username", "someone");
      } catch {
        // ignore
      }
    });
    await page.route("https://api.chess.com/**", (route) => route.fulfill({ status: 404, body: "{}" }));
    await page.goto("/");
    await expect(page.locator("#main-content")).toBeVisible();
    await expect(page.locator("#onboarding")).toHaveCount(0);
    await page.goto("/?tutorial=1");
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("the footer link replays it", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("chegga-web:tutorial", "done");
      } catch {
        // ignore
      }
    });
    await page.goto("/");
    // The footer sits at the bottom of the Studio Lab screen, under the tools.
    const menuToggle = page.locator("#studio-nav-toggle");
    if ((await menuToggle.getAttribute("aria-expanded")) === "false") await menuToggle.click();
    await page.locator('#studio-nav-list a[href="#lab-section"]').click();
    await page.locator("#replay-tutorial").click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
