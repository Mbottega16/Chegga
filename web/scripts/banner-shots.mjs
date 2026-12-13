#!/usr/bin/env node
// Phone screenshots of the games list with an achievement banner up, at three
// scroll positions, and once with no banner: for before/after pictures of a
// change to the banner. Serve a build first (vite preview on a free port).
//
//   node scripts/banner-shots.mjs <base url> <out dir>

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [base = "http://127.0.0.1:5199/", out = "banner-shots"] = process.argv.slice(2);
const URL = base.endsWith("/") ? base : `${base}/`;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});
const page = await ctx.newPage();
await page.addInitScript(() => {
  try {
    localStorage.setItem("chegga-web:tutorial", "done");
  } catch {
    // blocked storage
  }
});
await page.goto(URL);
await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
await page.waitForFunction(() => /Loaded \d+ sample games/.test(document.querySelector("#sync-log")?.textContent ?? ""), null, {
  timeout: 30_000,
});
await page.waitForSelector(".juice-banner-in", { timeout: 15_000 });
await page.waitForTimeout(500);
for (const y of [0, 500, 1000]) {
  await page.evaluate((to) => window.scrollTo(0, to), y);
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(out, `phone-games-scroll${y}-banner1.png`) });
}
// The last banner gone: the page is back to normal.
await page.waitForFunction(() => document.querySelectorAll("#juice-banner-host .juice-banner").length === 0, null, { timeout: 60_000 });
await page.waitForTimeout(500);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(250);
await page.screenshot({ path: join(out, "phone-games-scroll0-banner0.png") });
await browser.close();
console.log(`wrote 4 pictures to ${out}`);
