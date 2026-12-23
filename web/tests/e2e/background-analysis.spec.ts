import { test, expect } from "@playwright/test";

// Analyzing a new account's games used to add a line of text and a bar that
// changed with every game. It now shows as a ring and a count in the header
// button, which keeps its size (owner, 2026-12-20).
const PGN = "1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 4. d4 Nc6 5. d5 Nb8 0-1";

const game = (n: number) => ({
  url: `https://www.chess.com/game/live/${n}`,
  uuid: `bg-${n}`,
  pgn: `[White "tester"]\n[Black "rival"]\n[Result "0-1"]\n\n${PGN}`,
  time_control: "600",
  time_class: "rapid",
  rules: "chess",
  rated: true,
  end_time: 1_780_000_000 + n,
  white: { username: "tester", rating: 1200, result: "resigned" },
  black: { username: "rival", rating: 1250, result: "win" },
});

test("background analysis shows as a ring and a count that move nothing", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await page.route("https://api.chess.com/**", (route) => {
    const url = route.request().url();
    const body = url.endsWith("/games/archives")
      ? { archives: ["https://api.chess.com/pub/player/tester/games/2026/09"] }
      : { games: [1, 2, 3, 4, 5].map(game) };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
  const button = page.locator("#hero-analyze-btn");
  const idle = (await button.boundingBox())!;

  const toggle = page.locator("#studio-nav-toggle");
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
  await page.locator("#username").fill("tester");
  await page.locator("#username").press("Enter");

  await expect(page.locator("#header-sync-label")).toHaveText(/^\d+\/4$/, { timeout: 60_000 });
  await expect(button).toHaveAttribute("data-busy", "");
  await expect(button).toHaveAttribute("aria-label", /^Analyzing your games in the background: \d of 4$/);
  expect((await button.boundingBox())!.width).toBeCloseTo(idle.width, 0);
  await expect(page.locator("#background-analyze-log")).toBeHidden();

  await expect(button).not.toHaveAttribute("data-busy", "", { timeout: 90_000 });
  await expect(page.locator("#header-sync-label")).toHaveText(/^Sync(ed)?$/);
});
