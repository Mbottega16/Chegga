import { test, expect, type Page } from "@playwright/test";
import { openDrawer } from "./drawers";

// The review's music bar, in the real browser audio engine. Everything on its
// way to the speakers is turned down to nothing, and measured just before that.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("chegga-web:tutorial", "done");
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode;
    const w = window as unknown as { loudest: () => number };
    w.loudest = () => 0;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (!(args[0] instanceof AudioDestinationNode)) return connect.apply(this, args);
      const meter = this.context.createAnalyser();
      const mute = this.context.createGain();
      mute.gain.value = 0;
      connect.call(this, meter);
      connect.call(meter, mute);
      connect.call(mute, args[0]);
      const before = w.loudest;
      w.loudest = () => {
        const wave = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(wave);
        return Math.max(before(), ...wave.map(Math.abs));
      };
      return args[0];
    } as typeof AudioNode.prototype.connect;
  });
});

async function openReview(page: Page) {
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 }).catch(() => {});
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await openDrawer(page, "review");
  await page.locator("#recent-list li").first().click({ timeout: 30_000 });
  await expect(page.locator("#review-panel")).toBeVisible({ timeout: 30_000 });
}

const currentMove = (page: Page) =>
  page.evaluate(() => Number(document.querySelector('.rml-move[aria-current="step"]')?.getAttribute("data-review-index") ?? -1));
const loudest = (page: Page) => page.evaluate(() => (window as unknown as { loudest: () => number }).loudest());

test("plays the game as music: board follows, pause, jump to a move, stop", async ({ page }) => {
  test.setTimeout(60_000);
  const problems: string[] = [];
  const scripts: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("request", (r) => scripts.push(r.url()));
  await openReview(page);
  expect(scripts.filter((u) => /musicPanel/.test(u))).toEqual([]); // nothing loads before the tap

  const button = page.locator("#review-music-btn");
  await button.click();
  await expect(page.locator("#music-status")).toContainText("Playing");
  expect(scripts.filter((u) => /musicPanel.*\.js/.test(u)).length).toBeGreaterThan(0);
  await expect.poll(() => loudest(page), { intervals: [50] }).toBeGreaterThan(0.02); // real sound, not only a moving board
  await expect.poll(() => currentMove(page)).toBeGreaterThanOrEqual(2); // from the top, on its own
  expect(await currentMove(page)).toBeLessThan(20);

  // Pause holds the move and goes quiet.
  await page.locator("#music-play").click();
  await expect(page.locator("#music-status")).toContainText("Paused");
  await expect.poll(() => loudest(page)).toBeLessThan(0.001);
  const held = await currentMove(page);
  await page.waitForTimeout(800); // longer than a move
  expect(await currentMove(page)).toBe(held);

  // Clicking a move while it plays starts from there.
  await page.locator("#music-play").click();
  await page.locator('#review-moves-host .rml-move[data-review-index="30"]').click();
  await expect.poll(() => currentMove(page)).toBeGreaterThanOrEqual(31);
  await expect(page.locator("#music-status")).toContainText("Playing");

  // Twice the speed is heard as moves twice as close together.
  const pace = async () => {
    const from = await currentMove(page);
    await expect.poll(() => currentMove(page), { intervals: [20] }).toBeGreaterThan(from);
    const start = { move: await currentMove(page), at: Date.now() };
    await expect.poll(() => currentMove(page), { intervals: [20] }).toBeGreaterThanOrEqual(start.move + 3);
    return (Date.now() - start.at) / ((await currentMove(page)) - start.move);
  };
  const normal = await pace();
  await page.locator("#music-speed").fill("2");
  await expect(page.locator("#music-speed-out")).toHaveText("2×");
  expect(await pace()).toBeLessThan(normal * 0.75);

  await page.locator("#music-stop").click();
  await expect(page.locator("#music-status")).toContainText("Stopped");
  expect(await currentMove(page)).toBe(-1);
  await button.click(); // the same button puts the bar away
  await expect(page.locator("#review-music")).toBeHidden();
  expect(problems).toEqual([]);
});

test("mute and volume silence the music without stopping it", async ({ page }) => {
  await openReview(page);
  await page.locator("#review-music-btn").click();
  await expect.poll(() => loudest(page), { intervals: [50] }).toBeGreaterThan(0.02);
  await page.locator("#music-mute").click();
  await expect(page.locator("#music-mute")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => loudest(page)).toBeLessThan(0.001);
  const at = await currentMove(page);
  await expect.poll(() => currentMove(page)).toBeGreaterThan(at);
  expect(await loudest(page)).toBeLessThan(0.001);
  await page.locator("#music-volume").fill("0");
  await page.locator("#music-mute").click();
  await page.waitForTimeout(700); // past the next note
  expect(await loudest(page)).toBeLessThan(0.001);
});

test("saves the music as a MIDI file", async ({ page }) => {
  await openReview(page);
  await page.locator("#review-music-btn").click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#music-save").click()]);
  expect(download.suggestedFilename()).toMatch(/^chegga-game-[\w-]+\.mid$/);
  const chunks: Buffer[] = [];
  for await (const part of await download.createReadStream()) chunks.push(part as Buffer);
  const file = Buffer.concat(chunks);
  expect(file.subarray(0, 4).toString()).toBe("MThd");
  expect(file.length).toBeGreaterThan(300);
});

test("the music bar fits the screen, and leaving the review ends the music", async ({ page }) => {
  await openReview(page);
  await page.locator("#review-music-btn").click();
  await expect(page.locator("#music-status")).toContainText("Playing");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  const { width, height } = page.viewportSize()!;
  for (const control of await page.locator("#review-music button, #review-music input").all()) {
    const box = (await control.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
    if (width < 600) expect(box.height).toBeGreaterThanOrEqual(44);
  }
  // Another game opens with the bar put away.
  await page.evaluate(() => document.querySelector<HTMLElement>("#tab-games")!.click());
  await expect(page.locator("#review-music-btn")).toBeHidden();
  const covered = await currentMove(page);
  await page.waitForTimeout(1200);
  expect(await currentMove(page)).toBeLessThanOrEqual(covered + 1); // it paused with its controls out of sight
});

test.describe("offline", () => {
  test.use({ serviceWorkers: "allow" });
  test("plays with no connection once it has been used", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "Playwright's WebKit cannot load a page from a service worker offline");
    test.setTimeout(60_000);
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await openReview(page); // now controlled by the service worker
    await page.locator("#review-music-btn").click();
    await expect(page.locator("#music-status")).toContainText("Playing");
    await context.setOffline(true);
    await openReview(page);
    await page.locator("#review-music-btn").click();
    await expect(page.locator("#music-status")).toContainText("Playing");
    await expect.poll(() => currentMove(page)).toBeGreaterThanOrEqual(2);
  });
});
