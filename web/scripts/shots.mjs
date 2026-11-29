// Screenshots at phone, laptop and desktop size, plus WebKit.
// Usage: node scripts/shots.mjs <url> <out-dir>
import { chromium, webkit } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const [base = "http://localhost:5174/", out = "test-results/shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const sizes = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "laptop", width: 1366, height: 768 },
  { name: "desktop", width: 1920, height: 1080 },
  { name: "webkit-phone", width: 390, height: 844, mobile: true, engine: webkit },
];
const errors = [];
for (const s of sizes) {
  const browser = await (s.engine ?? chromium).launch();
  const page = await browser.newPage({
    viewport: { width: s.width, height: s.height },
    isMobile: !!s.mobile,
    hasTouch: !!s.mobile,
    colorScheme: "dark",
  });
  page.on("pageerror", (e) => errors.push(`${s.name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${s.name}: ${m.text()}`));
  const shot = async (label) => {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(out, `${s.name}-${label}.png`) });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) errors.push(`${s.name} ${label}: ${wide}px sideways scroll`);
  };
  try {
    await page.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
    await page.goto(base);
    await page.locator("#splash").waitFor({ state: "detached", timeout: 30000 });
    await shot("1-empty");
    await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
    await page.locator("#sync-log").filter({ hasText: /sample games/i }).waitFor({ state: "attached", timeout: 90000 });
    await shot("2-demo");
    await page.locator("#picker-section .picker-card").first().click();
    await page.locator("#review-panel").waitFor({ timeout: 90000 });
    await shot("3-review");
    await page.goto(new URL("#lab-section", base).href);
    await shot("4-lab");
  } catch (e) {
    errors.push(`${s.name}: ${e.message.split("\n")[0]}`);
  }
  await browser.close();
}
console.log(errors.join("\n") || "no errors");
