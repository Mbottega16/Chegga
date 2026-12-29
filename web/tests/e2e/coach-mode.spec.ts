import { test, expect, type Page } from "@playwright/test";

// Coaching mode: the switch under the connected account, the client list, and
// moving between a client and the coach's own games. Lichess is stubbed with
// one short game per player, so nothing depends on the network.

test.use({ actionTimeout: 15_000 }); // a blocked tap should fail fast

const PGN = "1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 4. d4 Nc6 0-1";

async function setUp(page: Page, url = "/", me = "coachme", note = "") {
  await page.route("https://lichess.org/api/**", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop()!;
    if (name === "nobody") return route.fulfill({ status: 404, body: "" });
    const game = {
      id: `game${name}`.padEnd(8, "x").slice(0, 8),
      rated: true,
      variant: "standard",
      speed: "rapid",
      createdAt: 1_780_000_000_000,
      lastMoveAt: 1_780_000_300_000,
      status: "resign",
      players: {
        white: { user: { name, id: name }, rating: 1200 },
        black: { user: { name: "rival", id: "rival" }, rating: 1250 },
      },
      winner: "black",
      opening: { eco: "C20", name: "King's Pawn Game" },
      pgn: `[White "${name}"]\n[Black "rival"]\n[TimeControl "600+0"]\n\n${PGN}`,
    };
    return route.fulfill({ status: 200, contentType: "application/x-ndjson", body: JSON.stringify(game) + "\n" });
  });
  await page.goto(url);
  if (note) await expect(page.locator(".onb-note")).toContainText(note);
  await page.getByRole("radio", { name: "Lichess" }).check();
  await page.locator("#onb-user").fill(me);
  await page.getByRole("button", { name: "Get my games" }).click();
  await expect(page.locator("#onboarding")).toHaveCount(0, { timeout: 30_000 });
}

async function openMenu(page: Page) {
  const toggle = page.locator("#studio-nav-toggle");
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
}

async function addClient(page: Page, name: string) {
  await page.locator("#client-site").selectOption("lichess");
  await page.locator("#client-username").fill(name);
  await page.locator("#client-add").click();
}

const account = (page: Page) => page.locator(".sync-account-row");

test.describe("coaching mode", () => {
  test("is off at first: no client entry and no coaching controls", async ({ page }) => {
    await setUp(page);
    await openMenu(page);
    await expect(page.locator("#coach-mode")).not.toBeChecked();
    await expect(page.locator("#nav-clients-link")).toBeHidden();
    await expect(page.locator("body")).not.toHaveAttribute("data-coaching", /.*/);
  });

  test("add a client, open their report, and come back to your own games", async ({ page }) => {
    test.setTimeout(120_000);
    await setUp(page);
    await openMenu(page);
    await expect(account(page)).toContainText("Connected as coachme");
    await expect(page.locator("#dossier-output")).toContainText("coachme", { timeout: 60_000 }); // their own report is ready
    await page.getByLabel("Coaching mode").check();
    await expect(page.locator("#drawer-clients")).toBeVisible(); // the switch leads straight to the list
    await expect(page.locator("#client-list")).toContainText("No clients yet");

    await addClient(page, "nobody");
    await expect(page.locator("#client-status")).toContainText('no account named "nobody"');
    await expect(page.locator("#client-list li")).toHaveCount(0);

    await addClient(page, "student1");
    await expect(page.locator("#client-list li")).toHaveCount(1, { timeout: 30_000 });
    // Record every name the report shows: the coach's own must never appear under a client.
    await page.evaluate(() => {
      const seen: string[] = ((window as any).__names = []);
      const note = () => {
        const sheet = document.querySelector<HTMLElement>("#dossier-output .dossier-sheet");
        if (document.querySelector("#sync-section[data-client]") && sheet?.offsetParent) seen.push(sheet.textContent ?? "");
        requestAnimationFrame(note);
      };
      note();
    });
    await page.locator("[data-client-open]").click();
    await expect(page.locator("#dossier-output .dossier-sheet")).toContainText("student1", { timeout: 90_000 });
    expect(await page.evaluate(() => (window as any).__names.filter((t: string) => t.includes("coachme")).length)).toBe(0);
    await openMenu(page);
    await expect(account(page)).toContainText("Client: student1");
    // The coach's own account is still the remembered one.
    expect(await page.evaluate(() => localStorage.getItem("chegga-web:last-username"))).toBe("coachme");

    await page.getByRole("button", { name: "My account" }).click();
    await openMenu(page);
    await expect(account(page)).toContainText("Connected as coachme");
    await expect(page.locator("#play-board-wrap")).toBeVisible();
  });

  test("search finds one client among several", async ({ page }) => {
    await setUp(page);
    await openMenu(page);
    await expect(page.locator("#client-search")).toBeHidden();
    await page.getByLabel("Coaching mode").check();
    for (const [i, name] of ["student1", "student2", "zoe"].entries()) {
      await addClient(page, name);
      await expect(page.locator("#client-list li")).toHaveCount(i + 1, { timeout: 30_000 });
    }
    await page.locator("#client-search").fill("ZO");
    await expect(page.locator("#client-list li")).toHaveCount(1);
    await page.locator("[data-client-open]").click(); // opens the one found, not the first one
    await openMenu(page);
    await expect(account(page)).toContainText("Client: zoe");
  });

  test("a coach's link leads a new player to send a link back, and that link adds them", async ({ page }) => {
    await setUp(page, "/#coach=lichess:coachkim", "player7", "coachkim wants to coach you");
    const dialog = page.locator("#invite-dialog");
    await expect(dialog).toContainText("Share your games with coachkim");
    const link = await page.locator("#invite-link").inputValue();
    expect(link).toMatch(/#player=lichess:player7$/);
    await dialog.getByRole("button", { name: "Close" }).click();
    expect(page.url()).not.toContain("coachkim");

    // The coach already has the app open, and pastes the link in the same tab.
    await page.evaluate(() => (location.hash = "#player=lichess:student9"));
    await expect(page.locator("#client-username")).toHaveValue("student9");
    await expect(page.locator("#client-list li")).toHaveCount(0); // nothing is added until the coach says so
    await page.locator("#client-add").click();
    await expect(page.locator("#client-list li")).toHaveCount(1, { timeout: 30_000 });
  });

  test("the list survives a reload, which returns to your own account; turning the mode off hides it", async ({ page }) => {
    test.setTimeout(120_000);
    await setUp(page);
    await openMenu(page);
    await page.getByLabel("Coaching mode").check();
    await addClient(page, "student1");
    await expect(page.locator("#client-list li")).toHaveCount(1, { timeout: 30_000 });
    await page.locator("[data-client-open]").click();
    await openMenu(page);
    await expect(account(page)).toContainText("Client: student1");

    await page.reload();
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });
    await openMenu(page);
    await expect(account(page)).toContainText("Connected as coachme", { timeout: 30_000 });
    await page.locator("#nav-clients-link").click();
    await expect(page.locator("#client-list li")).toHaveCount(1);
    await page.getByRole("button", { name: "Remove student1" }).click();
    await expect(page.locator("#client-list")).toContainText("No clients yet");
    if (await page.locator("#drawer-clients:modal").count()) await page.locator("#drawer-clients .side-drawer-close").click();

    await openMenu(page);
    await page.getByLabel("Coaching mode").uncheck();
    await expect(page.locator("#nav-clients-link")).toBeHidden();
  });
});
