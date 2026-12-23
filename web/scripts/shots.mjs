#!/usr/bin/env node
// Screenshot the main screens at the house sizes, headless, for before/after
// design checks. Serve a build first (vite preview on a free port).
//
//   node scripts/shots.mjs <base url> <out dir> [--webkit] [--light]
//
// Shots: first visit (tutorial), empty, sample games loaded, a game review,
// the review 8 moves in, the Studio Lab, one lab tool. Prints page errors.

import { chromium, webkit } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [base = "http://127.0.0.1:5199/", out = "shots"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const useWebkit = process.argv.includes("--webkit");
const light = process.argv.includes("--light"); // the app's Light display mode
const URL = base.endsWith("/") ? base : `${base}/`;
mkdirSync(out, { recursive: true });

const SIZES = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "laptop", width: 1366, height: 768 },
  { name: "desktop", width: 1920, height: 1080 },
];

const browser = useWebkit
  ? await webkit.launch({ headless: true })
  : await chromium.launch({ headless: true, args: ["--use-angle=d3d11"] });
const problems = [];
const prefix = `${useWebkit ? "webkit-" : ""}${light ? "light-" : ""}`;

for (const s of SIZES) {
  const ctx = await browser.newContext({
    viewport: { width: s.width, height: s.height },
    isMobile: useWebkit ? undefined : !!s.mobile,
    hasTouch: !!s.mobile,
    colorScheme: light ? "light" : "dark",
  });
  if (light) await ctx.addInitScript(() => localStorage.setItem("chegga:theme:mode", "light"));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${s.name} pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${s.name} console: ${m.text()}`);
  });
  const shot = async (label, fullPage = false) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(out, `${prefix}${s.name}-${label}.png`), fullPage });
  };
  // No sideways scroll on any screen.
  const checkOverflow = async (label) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (extra > 1) problems.push(`${s.name} ${label}: ${extra}px sideways scroll`);
  };

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  await shot("01-first-visit");
  await page.evaluate(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {}
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  await shot("02-empty");
  await checkOverflow("empty");
  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await page.locator("#sync-log").filter({ hasText: /sample games/i }).waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await shot("03-demo");
  await page.locator('[data-drawer="drawer-games"]').click().catch(() => {});
  const card = page.locator("#picker-section .picker-card, #recent-list .recent-row, #recent-list li").first();
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded().catch(() => {});
    await card.click().catch((e) => problems.push(`${s.name} card click: ${e.message}`));
    await page.locator("#review-panel").waitFor({ state: "visible", timeout: 120000 }).catch((e) => problems.push(`${s.name} review: ${e.message}`));
    await page.waitForTimeout(2500);
    await shot("04-review");
    await shot("04-review-full", true);
    await checkOverflow("review");
    await page.keyboard.press("Home").catch(() => {});
    for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight").catch(() => {});
    await shot("05-review-move8");
  } else problems.push(`${s.name}: no game card to open`);
  await page.goto(`${URL}#lab-section`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  await shot("06-lab");
  await checkOverflow("lab");
  await page.goto(`${URL}#open=motifs-section`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  await shot("07-lab-motifs");
  await ctx.close();
}
await browser.close();
console.log(problems.length ? problems.join("\n") : "no page errors, no sideways scroll");
