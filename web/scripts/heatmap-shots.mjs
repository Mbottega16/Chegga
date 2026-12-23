#!/usr/bin/env node
// Screenshots of the review's candidate-move heat map: the three automatic
// looks (Chegga/Harbor, Chess.com/Meadow, Lichess/Tan) in both palettes, at the
// house sizes, with a sample game's worst move open. For the heat map sign-off
// (task A7). Serve a build first (vite preview on a free port).
//
//   node scripts/heatmap-shots.mjs <base url> <out dir> [--webkit]

import { chromium, webkit } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [base = "http://127.0.0.1:5199/", out = "heatmap-shots"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const useWebkit = process.argv.includes("--webkit");
const URL = base.endsWith("/") ? base : `${base}/`;
mkdirSync(out, { recursive: true });

const SIZES = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "laptop", width: 1366, height: 768 },
  { name: "desktop", width: 1920, height: 1080 },
];
const LOOKS = [
  { name: "chegga-harbor", site: null },
  { name: "chesscom-meadow", site: "chesscom" },
  { name: "lichess-tan", site: "lichess" },
];
const PALETTES = [
  { name: "default", colorblind: "0" },
  { name: "colourblind", colorblind: "1" },
];

const browser = useWebkit ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true });
const problems = [];
const prefix = useWebkit ? "webkit-" : "";

for (const size of SIZES) {
  for (const look of LOOKS) {
    for (const palette of PALETTES) {
      const ctx = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        isMobile: useWebkit ? undefined : !!size.mobile,
        hasTouch: !!size.mobile,
        colorScheme: "dark",
      });
      await ctx.addInitScript(
        ([site, colorblind]) => {
          try {
            localStorage.setItem("chegga-web:tutorial", "done");
            if (site) localStorage.setItem("chegga-web:last-site", site);
            localStorage.setItem("chegga-web:colorblind-palette", colorblind);
          } catch {}
        },
        [look.site, palette.colorblind],
      );
      const page = await ctx.newPage();
      page.on("pageerror", (e) => problems.push(`${size.name}/${look.name}/${palette.name} pageerror: ${e.message}`));
      await page.goto(URL, { waitUntil: "networkidle" });
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
      await page.locator('[data-drawer="drawer-review"]').click();
      await page.locator("#recent-list li").first().click({ timeout: 30000 }).catch((e) => problems.push(`open game: ${e.message}`));
      await page.locator("#review-panel").waitFor({ state: "visible", timeout: 60000 }).catch((e) => problems.push(`review: ${e.message}`));
      await page.keyboard.press("w"); // the worst move
      await page.locator("#review-heatmap-btn").click().catch((e) => problems.push(`heat map button: ${e.message}`));
      await page
        .locator("#review-candidates .candidate-chip")
        .first()
        .waitFor({ timeout: 60000 })
        .catch((e) => problems.push(`${size.name}/${look.name}/${palette.name}: no candidates: ${e.message}`));
      await page.mouse.move(1, 1);
      await page.waitForTimeout(1200);
      const wrap = page.locator("#play-board-wrap");
      await wrap.scrollIntoViewIfNeeded().catch(() => {});
      await page.screenshot({ path: join(out, `${prefix}${size.name}-${look.name}-${palette.name}.png`) });
      await ctx.close();
    }
  }
}
await browser.close();
console.log(problems.length ? problems.join("\n") : "no page errors");
