import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

// Click-through of what the 2026-08-28 and 2026-08-29 batches pushed, on a live
// deploy: the skip link, the hero buttons and jump bar (now the header Sync
// button and the Studio Menu), the card headers, the feedback widgets, quieter
// status lines, readable grey text, and the phone pass.
//
//   SMOKE_URL=https://chegga-web.vercel.app npx playwright test live-aug-batches
//   (add LIVE_SHOTS=<folder> to save a picture of each step)
//
// Skipped unless SMOKE_URL is set: it talks to Featurebase and Tally.
test.skip(!process.env.SMOKE_URL, "set SMOKE_URL to a deployed address to run this");

const SHOTS = process.env.LIVE_SHOTS;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

async function open(page: Page) {
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 40_000 });
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  const dir = `${SHOTS}/${test.info().project.name}`;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

const openMenu = async (page: Page) => {
  const toggle = page.locator("#studio-nav-toggle");
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
};

/** Contrast ratio of two rgb() strings (WCAG relative luminance). */
function ratio(a: string, b: string): number {
  const lum = (c: string) => {
    const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test.describe("2026-08-28 batch, on the live build", () => {
  test("skip link: first Tab lands on it and Enter moves to the main content", async ({ page }, info) => {
    // Safari's engine does not Tab to links or buttons unless the person turns on
    // "Press Tab to highlight each item" (or uses Option+Tab), so there is nothing to test here.
    test.skip(info.project.name === "webkit", "WebKit skips links when Tab is pressed by default");
    await open(page);
    await page.keyboard.press("Tab");
    const skip = page.locator("a.skip-link");
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await shot(page, "skip-link");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator("#main-content")).toBeAttached();
  });

  test("the hero's two buttons now live in the header and the menu, and both do something", async ({ page }) => {
    await open(page);
    // "Analyze my games" became the header Sync button: with no username it must say so, not do nothing.
    const sync = page.locator("#hero-analyze-btn");
    await expect(sync).toBeVisible();
    await sync.click();
    await page.waitForTimeout(600);
    const asked = await page.evaluate(() => ({
      focused: document.activeElement?.id,
      toast: (document.querySelector(".toast, [role=status], #sync-log")?.textContent ?? "").trim().slice(0, 120),
      usernameVisible: !!document.querySelector("#username")?.getBoundingClientRect().height,
    }));
    test.info().annotations.push({ type: "sync-with-no-username", description: JSON.stringify(asked) });
    expect(asked.focused === "username" || asked.toast.length > 0, `Sync with no username did nothing visible: ${JSON.stringify(asked)}`).toBe(true);
    await shot(page, "header-sync-empty");

    // "Play a bot instead" became the menu's Play vs. Bot.
    await open(page);
    await openMenu(page);
    await page.locator('#studio-nav-list a[href="#play-section"]').click();
    await expect(page.locator("#play-section")).toBeVisible();
    await shot(page, "play-from-menu");
  });

  test("jump bar: every menu link opens its screen with the heading in view, not under the top bar", async ({ page }) => {
    await open(page);
    const hrefs = await page.locator("#studio-nav-list a[href^='#']").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    const seen: string[] = [];
    for (const href of hrefs) {
      await open(page);
      await openMenu(page);
      await page.locator(`#studio-nav-list a[href="${href}"]`).click();
      const target = page.locator(href);
      await expect(target, `${href} did not open`).toBeVisible();
      await page.waitForTimeout(400);
      // The Play screen is the board alone and has no heading; use its top edge then.
      const heading = target.locator("h1, h2, h3").first();
      const hasHeading = (await heading.count()) > 0;
      if (!hasHeading) test.info().annotations.push({ type: "no-heading", description: href });
      const box = await (hasHeading ? heading : target).boundingBox();
      const topBar = await page.evaluate(() => {
        const bars = [...document.querySelectorAll<HTMLElement>("header, .sticky, [class*=sticky]")].filter((e) => getComputedStyle(e).position === "sticky" || getComputedStyle(e).position === "fixed");
        return Math.max(0, ...bars.map((e) => e.getBoundingClientRect().bottom).filter((v) => v > 0 && v < 200));
      });
      if (box) expect(box.y, `${href}: heading sits under a sticky bar`).toBeGreaterThanOrEqual(Math.min(topBar, 120) - 2);
      seen.push(href);
    }
    test.info().annotations.push({ type: "menu-links", description: seen.join(" ") });
  });

  test("card headers that act as buttons: Tab reaches them and Enter folds and unfolds", async ({ page }) => {
    await open(page);
    const heads = page.locator('[role="button"][aria-expanded]:visible');
    const n = await heads.count();
    test.info().annotations.push({ type: "role-button-headers", description: String(n) });
    test.skip(n === 0, "no card header acts as a button any more (the cards were replaced by Studio Lab tools)");
    for (let i = 0; i < n; i++) {
      const h = heads.nth(i);
      await h.focus();
      await expect(h).toBeFocused();
      const before = await h.getAttribute("aria-expanded");
      await page.keyboard.press("Enter");
      await expect.poll(() => h.getAttribute("aria-expanded"), { message: `header ${i} did not fold on Enter` }).not.toBe(before);
      await page.keyboard.press("Enter");
      await expect.poll(() => h.getAttribute("aria-expanded")).toBe(before);
    }
  });

  test("status lines are not set in the mono font; grey text reads at 4.5:1 or better", async ({ page }) => {
    await open(page);
    const info = await page.evaluate(() => {
      const mono = [...document.querySelectorAll<HTMLElement>(".status-line:not(.is-data)")]
        .filter((e) => e.getBoundingClientRect().height > 0)
        .map((e) => getComputedStyle(e).fontFamily)
        .filter((f) => /mono|courier|consolas/i.test(f));
      const grey = [...document.querySelectorAll<HTMLElement>(".tagline, .muted, .status-line, .lab-tile-blurb, small, [class*=muted]")]
        .filter((e) => e.getBoundingClientRect().height > 0 && (e.textContent ?? "").trim().length > 3)
        .slice(0, 40)
        .map((e) => {
          let bg = "";
          for (let n: HTMLElement | null = e; n; n = n.parentElement) {
            const c = getComputedStyle(n).backgroundColor;
            if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) { bg = c; break; }
          }
          return { cls: String(e.className).slice(0, 30), color: getComputedStyle(e).color, bg: bg || getComputedStyle(document.body).backgroundColor };
        });
      return { mono, grey };
    });
    expect(info.mono, "status lines in a mono font").toEqual([]);
    const low = info.grey.map((g) => ({ ...g, r: ratio(g.color, g.bg) })).filter((g) => g.r < 4.5);
    expect(low, `grey text under 4.5:1: ${JSON.stringify(low.slice(0, 3))}`).toEqual([]);
  });

  test("Feedback: the menu item opens a form that loads Tally only then, and the form is really there", async ({ page }) => {
    // Found 2026-12-11: https://tally.so/r/aQqJVq answers "page was not found" (HTTP 404), so every
    // visitor sees Tally's error page inside the Feedback dialog. Only the owner's Tally account can
    // fix it (a new form id in feedbackForm.ts, or republishing the form). This marks the test as an
    // expected failure; when the form is fixed it will report "passed unexpectedly", then delete the line.
    test.fail(true, "the Tally form aQqJVq returns 404");
    const hosts: string[] = [];
    page.on("request", (r) => {
      try {
        hosts.push(new URL(r.url()).host);
      } catch {
        // data: and blob: addresses have no host
      }
    });
    await open(page);
    expect(hosts.some((h) => /tally\.so|featurebase/.test(h)), "a feedback service was contacted before anyone asked").toBe(false);
    await openMenu(page);
    await page.locator("#studio-nav-list").getByText("Feedback", { exact: true }).click();
    await expect(page.locator("#feedback-dialog")).toBeVisible();
    const frame = page.locator("#tally-embed iframe[src*='tally.so/embed']");
    await expect(frame).toBeVisible({ timeout: 20_000 });
    await shot(page, "feedback-dialog");
    // The form itself, not Tally's error page, must be inside the frame.
    await page.waitForTimeout(4000);
    await expect(page.frameLocator("#tally-embed iframe").getByText(/page was not found/i)).toHaveCount(0);
    // The August batch added a Featurebase "Feedback" button (#feedback-btn). The markup no longer
    // has it, so feedback.ts stays idle: record that, and that nothing from Featurebase was contacted.
    test.info().annotations.push({ type: "featurebase-button", description: (await page.locator("#feedback-btn").count()) ? "present" : "absent from the page" });
    expect(hosts.some((h) => /featurebase/.test(h)), "Featurebase was contacted").toBe(false);
    await page.keyboard.press("Escape");
    await expect(page.locator("#feedback-dialog")).toBeHidden();
  });
});

test.describe("2026-08-29 phone pass, on the live build", () => {
  test("no sideways scroll; text fields are 16px so iOS does not zoom; the board fits", async ({ page }, info) => {
    test.skip(info.project.name === "desktop", "phone widths only");
    await open(page);
    const r = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small: [...document.querySelectorAll<HTMLElement>("input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea")]
        .filter((e) => e.getBoundingClientRect().height > 0)
        .map((e) => ({ id: e.id || e.className, px: parseFloat(getComputedStyle(e).fontSize) }))
        .filter((f) => f.px < 16),
      board: document.querySelector(".play-board")?.getBoundingClientRect().right ?? 0,
      vw: document.documentElement.clientWidth,
    }));
    expect(r.overflow).toBeLessThanOrEqual(2);
    expect(r.small, "form fields under 16px").toEqual([]);
    expect(r.board).toBeLessThanOrEqual(r.vw);
    await shot(page, "phone-home");
  });
});
