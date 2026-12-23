// Accessibility check: tab order, focus rings, phone touch-target sizes, and
// chart information that only shows on hover. Writes <out dir>/a11y.json.
//   node scripts/a11y-check.mjs [url] <out dir>     (default url: the live site)
import { chromium, devices } from "playwright";
import { writeFileSync } from "node:fs";

const URL = process.argv[2] || "https://chegga-web.vercel.app/";
const OUT = process.argv[3];
const b = await chromium.launch({ headless: true });
const res = { url: URL, when: new Date().toISOString() };

async function ready(p, review) {
  await p.addInitScript(() => localStorage.setItem("chegga-web:tutorial", "done"));
  await p.goto(URL);
  await p.locator("#splash").waitFor({ state: "detached", timeout: 40000 });
  if (review) {
    await p.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
    await p.locator('[data-drawer="drawer-review"]').click();
    await p.locator("#recent-list li").first().click({ timeout: 30000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
    await p.evaluate(() => window.scrollTo(0, 0));
  }
}

const describe = () => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const r = e.getBoundingClientRect();
  const cs = getComputedStyle(e);
  const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
  const name = (e.getAttribute("aria-label") || e.textContent || e.getAttribute("title") || e.getAttribute("placeholder") || "")
    .trim().replace(/\s+/g, " ").slice(0, 50);
  return { tag: e.tagName.toLowerCase(), id: e.id, name, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), ring, visible: r.width > 0 && r.height > 0 };
};

for (const [label, review] of [["home", false], ["review", true]]) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await ready(p, review);
  const stops = [];
  for (let i = 0; i < 70; i++) {
    await p.keyboard.press("Tab");
    stops.push(await p.evaluate(describe));
  }
  res["tab_" + label] = stops;
  await p.close();
}

const m = await b.newPage(devices["Pixel 7"]);
await ready(m, true);
res.touch = await m.evaluate(() => {
  const sel = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], [tabindex]:not([tabindex="-1"]), summary';
  return [...document.querySelectorAll(sel)].map((e) => {
    // a checkbox or radio inside its label: the label is the tap target
    const box = (e.type === "checkbox" || e.type === "radio") && e.closest("label") ? e.closest("label") : e;
    const r = box.getBoundingClientRect();
    const cs = getComputedStyle(e);
    if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || e.closest("[hidden]")) return null;
    const inline = !!e.closest("footer p, p, li > span");
    const name = (e.getAttribute("aria-label") || e.textContent || e.id || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const cls = typeof e.className === "string" ? e.className.split(" ")[0] : "";
    return { tag: e.tagName.toLowerCase(), id: e.id, cls, name, w: Math.round(r.width), h: Math.round(r.height), inline };
  }).filter(Boolean);
});
res.charts = await m.evaluate(() => ({
  evalNodes: [...document.querySelectorAll(".eval-graph-node")].map((n) => ({ focusable: n.tabIndex >= 0, label: !!n.getAttribute("aria-label") })),
  evalRegionLabel: document.querySelector(".eval-graph-container")?.getAttribute("aria-label") ?? null,
  svgTitles: document.querySelectorAll("svg title").length,
  dataTipsWithoutName: [...document.querySelectorAll("[data-tip]")].filter((e) => !e.getAttribute("aria-label")).map((e) => e.id || String(e.className)),
}));
await m.screenshot({ path: OUT + "/phone-review.png" });
await m.close();
await b.close();
writeFileSync(OUT + "/a11y.json", JSON.stringify(res, null, 1));
console.log("ok");
