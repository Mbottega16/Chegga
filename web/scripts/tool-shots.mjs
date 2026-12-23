#!/usr/bin/env node
// Screenshots of every Studio Lab tool and a few review states, with the sample
// games, at phone and laptop size: for before/after pictures of a styling change.
// Serve a build first (vite preview on a free port). Compare two runs with
// byte equality (identical files need no look) and view the ones that differ.
//
//   node scripts/tool-shots.mjs <base url> <out dir> [--light]

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [base = "http://127.0.0.1:5199/", out = "tool-shots"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const light = process.argv.includes("--light");
const URL = base.endsWith("/") ? base : `${base}/`;
mkdirSync(out, { recursive: true });

const SIZES = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "laptop", width: 1366, height: 768 },
];
const TOOLS = [
  "puzzles", "themed", "vision", "endgames", "redeem", "insights", "motifs", "dna", "time", "convert",
  "explorer", "heatmap", "blunder-rate", "consistency", "patterns", "rivals", "road", "plan", "achievements",
];

const browser = await chromium.launch({ headless: true });
const problems = [];
for (const size of SIZES) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    isMobile: !!size.mobile,
    hasTouch: !!size.mobile,
    colorScheme: light ? "light" : "dark",
  });
  await ctx.addInitScript((isLight) => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
      if (isLight) localStorage.setItem("chegga:theme:mode", "light");
    } catch {}
  }, light);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${size.name} pageerror: ${e.message}`));
  const shot = async (name) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(out, `${size.name}-${name}.png`), fullPage: true });
  };
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await page.locator("#recent-list li").first().waitFor({ state: "attached", timeout: 30000 });
  await page.waitForTimeout(6000); // let the start-up banner finish
  for (const id of TOOLS) {
    await page.goto(`${URL}#open=${id}-section`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await shot(`tool-${id}`);
  }
  // review states: the worst move (blunder DNA pills, grade chips), the shortcuts panel
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await page.locator('[data-drawer="drawer-review"]').click();
  await page.locator("#recent-list li").first().click({ timeout: 30000 });
  await page.locator("#review-panel").waitFor({ timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.keyboard.press("w");
  await shot("review-worst-move");
  await page.locator("#review-kbd-help-btn").click().catch(() => {});
  await shot("review-shortcuts");
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join("\n") : "no page errors");
