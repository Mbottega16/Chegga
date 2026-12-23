#!/usr/bin/env node
// Accessibility audit of a running Chegga build (live or local), headless.
//
//   node scripts/a11y-audit.mjs <base url> <out json> [--webkit]
//
// Four checks, run on the landing page, the sample-games picker, a game
// review and the Studio Lab, at laptop size (keyboard) and phone size (touch):
//   1. tab order      - Tab through the page; flag hidden/off-screen stops,
//                       positive tabindex, and big backwards jumps.
//   2. focus states   - each stop must look different when focused.
//   3. no-hover info  - what a keyboard or touch user gets where a mouse user
//                       gets a hover tooltip (title="", data-tip, SVG <title>).
//   4. touch targets  - size of every visible control at 390 px wide.
// Writes raw findings as JSON; the human report is written from that.

import { chromium, webkit } from "playwright";
import { writeFileSync } from "node:fs";

const [base = "http://127.0.0.1:5174/", outFile = "a11y-audit.json"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const useWebkit = process.argv.includes("--webkit");
const URL = base.endsWith("/") ? base : `${base}/`;
const browser = useWebkit ? await webkit.launch() : await chromium.launch();
const result = { url: URL, engine: useWebkit ? "webkit" : "chromium", date: new Date().toISOString(), screens: [] };

const INTERACTIVE = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link], [role=menuitem], [tabindex]:not([tabindex="-1"])';

// Runs in the page: a short description + visibility facts for the focused element.
const describeFocus = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const label = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || el.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const sig = (s) => [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderTopColor, s.borderTopWidth, s.backgroundColor, s.color, s.textDecorationLine, s.transform, s.filter, s.opacity].join("|");
  // Nearest ancestor that clips (to tell "scrolled off" from "clipped away").
  const vis = cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0.05 && r.width > 0 && r.height > 0;
  return {
    id: el.id || "",
    tag: el.tagName.toLowerCase() + (el.getAttribute("role") ? `[${el.getAttribute("role")}]` : ""),
    cls: (el.getAttribute("class") || "").split(/\s+/).slice(0, 2).join("."),
    label,
    tabindex: el.getAttribute("tabindex"),
    x: Math.round(r.left), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height),
    visible: vis,
    focusSig: sig(cs),
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
    boxShadow: cs.boxShadow === "none" ? "" : cs.boxShadow.slice(0, 60),
  };
};

// The same element's style signature when NOT focused (blur, read, refocus).
const unfocusedSig = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const sig = (s) => [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderTopColor, s.borderTopWidth, s.backgroundColor, s.color, s.textDecorationLine, s.transform, s.filter, s.opacity].join("|");
  el.blur();
  const s = sig(getComputedStyle(el));
  return s;
};

async function tabAudit(page, label, maxStops = 80) {
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur?.(); });
  const stops = [];
  const seen = new Set();
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(40);
    const d = await page.evaluate(describeFocus);
    if (!d) { stops.push({ n: i + 1, lostFocus: true }); continue; }
    const key = `${d.id}|${d.tag}|${d.cls}|${d.label}|${d.x}|${d.y}`;
    if (seen.has(key)) { stops.push({ n: i + 1, loop: true, ...d }); break; }
    seen.add(key);
    // Compare focused vs. unfocused style, then put focus back.
    const handle = await page.evaluateHandle(() => document.activeElement);
    const un = await page.evaluate(unfocusedSig);
    await handle.evaluate((el) => el.focus({ focusVisible: true }));
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const d2 = await page.evaluate(describeFocus);
    d.focusChange = un !== null && d2 ? un !== d2.focusSig : null;
    delete d.focusSig;
    stops.push({ n: i + 1, ...d });
  }
  const problems = [];
  let prev = null;
  for (const s of stops) {
    if (s.lostFocus) { continue; } // end of the cycle: focus leaves the page to the browser, then wraps
    if (!s.visible || s.w <= 2 || s.h <= 2) problems.push(`stop ${s.n}: focus on an invisible/1px control (${s.tag}#${s.id} ${s.w}x${s.h} "${s.label}")`);
    if (s.tabindex && Number(s.tabindex) > 0) problems.push(`stop ${s.n}: positive tabindex ${s.tabindex} (${s.tag}#${s.id})`);
    if (s.focusChange === false) problems.push(`stop ${s.n}: NO visible focus style (${s.tag}${s.id ? "#" + s.id : "." + s.cls} "${s.label}")`);
    // Backwards jump = real order problem only if it is not a column change
    // (x moves right) and not the end-of-page wrap back to the first stop.
    if (prev && !s.loop && s.n > 1 && s.y < prev.y - 150 && s.x < prev.x + 150 && s.id !== "skip" && !/^Skip to/.test(s.label)) problems.push(`stop ${s.n}: focus jumped back up ${prev.y - s.y}px (${prev.tag}#${prev.id} -> ${s.tag}#${s.id} "${s.label}")`);
    prev = s;
  }
  return { label, stopCount: stops.filter((s) => !s.lostFocus && !s.loop).length, stops, problems };
}

async function targetAudit(page, label) {
  const items = await page.evaluate((sel) => {
    const out = [];
    for (const el of document.querySelectorAll(sel)) {
      const cs = getComputedStyle(el);
      let r = el.getBoundingClientRect();
      if (cs.visibility === "hidden" || cs.display === "none" || r.width === 0 || r.height === 0) continue;
      // A checkbox/radio is hit through its label too: measure the bigger box.
      if (el.tagName === "INPUT" && /checkbox|radio/.test(el.type)) {
        const lab = el.closest("label") || (el.id ? document.querySelector(`label[for="${el.id}"]`) : null);
        if (lab) { const lr = lab.getBoundingClientRect(); if (lr.width * lr.height > r.width * r.height) r = lr; }
      }
      // Visually hidden on purpose (sr-only submit button): not a touch target.
      if (r.width <= 2 && r.height <= 2) continue;
      // Skip anything inside a closed/hidden ancestor
      if (el.closest("[hidden], [aria-hidden=true], [inert]")) continue;
      // Inside a closed <details> (only its <summary> shows): not on screen.
      const det = el.closest("details:not([open])");
      if (det && !el.closest("summary")) continue;
      // Inline links inside running text are exempt from the 24px rule (WCAG 2.5.8).
      const inline = el.tagName === "A" && cs.display === "inline" && el.parentElement && /[A-Za-z]{3,} /.test(el.parentElement.textContent || "") && (el.parentElement.textContent || "").length > (el.textContent || "").length + 20;
      out.push({
        id: el.id || "", tag: el.tagName.toLowerCase(), cls: (el.getAttribute("class") || "").split(/\s+/).slice(0, 2).join("."),
        label: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 36),
        w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, inline,
        y: Math.round(r.top + window.scrollY),
      });
    }
    return out;
  }, INTERACTIVE);
  const under24 = items.filter((i) => !i.inline && (i.w < 24 || i.h < 24));
  const under44 = items.filter((i) => !i.inline && (i.w < 44 || i.h < 44) && !(i.w < 24 || i.h < 24));
  return { label, total: items.length, under24, under44, inlineExempt: items.filter((i) => i.inline).length };
}

// What a non-mouse user gets where a mouse user gets a tooltip.
async function tooltipAudit(page, label) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const focusable = (el) => el.matches('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])') || !!el.closest('a[href], button, [tabindex]:not([tabindex="-1"])');
    const rows = [];
    for (const el of document.querySelectorAll("[title], svg title, [data-tip]")) {
      const host = el.tagName.toLowerCase() === "title" ? el.parentElement : el;
      if (!host || !vis(host)) continue;
      const text = el.tagName.toLowerCase() === "title" ? el.textContent : el.getAttribute("title") || el.getAttribute("data-tip") || "";
      const kind = el.hasAttribute("data-tip") ? "data-tip" : el.tagName.toLowerCase() === "title" ? "svg-title" : "title-attr";
      const name = host.getAttribute("aria-label") || host.textContent?.trim().replace(/\s+/g, " ").slice(0, 60) || "";
      // The tooltip text is "also available" if it is the control's accessible name
      // or is already in the element's visible text.
      const sameAsName = !!text && (name.includes(text.trim()) || (host.getAttribute("aria-label") || "") === text);
      rows.push({
        kind, tag: host.tagName.toLowerCase(), id: host.id || "", cls: (host.getAttribute("class") || "").split(/\s+/).slice(0, 2).join("."),
        tip: text.trim().slice(0, 70), focusable: focusable(host),
        accessibleName: sameAsName || !!host.getAttribute("aria-label"),
        role: host.getAttribute("role") || "", ariaLabel: !!host.getAttribute("aria-label"),
        ariaHidden: !!host.closest("[aria-hidden=true]"),
      });
    }
    // Hover-only = tooltip text that no keyboard or touch user can reach.
    const hoverOnly = rows.filter((r) => !r.focusable && !r.ariaLabel && !r.accessibleName);
    return { label: "", total: rows.length, hoverOnly, rows: rows.length };
  }).then((r) => ({ ...r, label }));
}

async function newPage(viewport, touch) {
  const ctx = await browser.newContext({
    viewport, isMobile: touch && !useWebkit ? true : undefined, hasTouch: touch,
    serviceWorkers: "block",
  });
  await ctx.addInitScript(() => { try { localStorage.setItem("chegga-web:tutorial", "done"); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { ctx, page, errors };
}

const SIZES = [
  { name: "laptop 1366", viewport: { width: 1366, height: 768 }, touch: false },
  { name: "phone 390", viewport: { width: 390, height: 844 }, touch: true },
];

for (const s of SIZES) {
  const { ctx, page, errors } = await newPage(s.viewport, s.touch);
  const screens = [];

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  screens.push({ name: "landing (no games)", tab: await tabAudit(page, "landing"), targets: await targetAudit(page, "landing"), tips: await tooltipAudit(page, "landing") });

  await page.evaluate(() => window.dispatchEvent(new Event("chegga:load-demo")));
  await page.locator("#demo-banner").waitFor({ state: "visible", timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2500);
  screens.push({ name: "sample games picker", tab: await tabAudit(page, "picker"), targets: await targetAudit(page, "picker"), tips: await tooltipAudit(page, "picker") });

  await page.locator('[data-drawer="drawer-games"]').click().catch(() => {});
  const card = page.locator("#picker-section .picker-card, #recent-list .recent-row, #recent-list li").first();
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded().catch(() => {});
    await card.click().catch(() => {});
    await page.locator("#review-panel").waitFor({ state: "visible", timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(6000); // engine warms up, chips + curve render
    const dataTip = await page.evaluate(async () => {
      const out = { total: 0, iconOnly: 0, shownOnFocus: 0, notShownOnFocus: [] };
      for (const el of document.querySelectorAll("#review-panel [data-tip]")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        out.total++;
        if (!(el.textContent || "").trim()) out.iconOnly++;
        if (el.disabled) { out.disabled = (out.disabled || 0) + 1; continue; } // a disabled button cannot take focus
        el.focus({ focusVisible: true });
        await new Promise((res) => setTimeout(res, 260)); // the label fades in over 120 ms
        const a = getComputedStyle(el, "::after");
        if (a.visibility === "visible" && parseFloat(a.opacity) > 0.9) out.shownOnFocus++; else out.notShownOnFocus.push(el.getAttribute("aria-label") || el.id);
        el.blur();
      }
      return out;
    });
    screens.push({ name: "game review", dataTip, tab: await tabAudit(page, "review", 100), targets: await targetAudit(page, "review"), tips: await tooltipAudit(page, "review") });
  }

  // Studio Lab tool screens: load each by its address (#open=<card id>).
  for (const [name, card] of [["Studio Lab: tool list", ""], ["Lab: puzzle-section", "puzzle-section"], ["Lab: lichess-puzzle-section", "lichess-puzzle-section"], ["Lab: vision-section", "vision-section"], ["Lab: practice-section", "practice-section"], ["Lab: redemption-section", "redemption-section"], ["Lab: insights-section", "insights-section"], ["Lab: motifs-section", "motifs-section"], ["Lab: dna-section", "dna-section"], ["Lab: time-section", "time-section"], ["Lab: convert-section", "convert-section"], ["Lab: opening-section", "opening-section"], ["Lab: depth-section", "depth-section"], ["Lab: trends-section", "trends-section"], ["Lab: blunder-rate-section", "blunder-rate-section"], ["Lab: consistency-section", "consistency-section"], ["Lab: patterns-section", "patterns-section"], ["Lab: rivals-section", "rivals-section"], ["Lab: road-section", "road-section"], ["Lab: weekly-plan-section", "weekly-plan-section"], ["Lab: achievements-section", "achievements-section"]]) {
    await page.goto(card ? `${URL}#open=${card}` : URL, { waitUntil: "networkidle" });
    if (!card) {
      await page.evaluate(() => document.querySelector('a.studio-nav-link[href="#lab-section"]')?.click());
      await page.waitForTimeout(800);
    } else {
      await page.reload({ waitUntil: "networkidle" });
    }
    await page.waitForTimeout(2500);
    const shown = await page.evaluate(() => document.querySelector("#lab-view")?.getBoundingClientRect().width || 0);
    screens.push({ name, labVisible: shown > 0, tab: await tabAudit(page, name, 60), targets: await targetAudit(page, name), tips: await tooltipAudit(page, name) });
  }

  result.screens.push({ size: s.name, touch: s.touch, pageErrors: errors, screens });
  await ctx.close();
}

await browser.close();
writeFileSync(outFile, JSON.stringify(result, null, 1));
for (const sz of result.screens) {
  for (const sc of sz.screens) {
    console.log(`${sz.size} | ${sc.name}: ${sc.tab.stopCount} tab stops, ${sc.tab.problems.length} tab/focus problems, ${sc.targets.under24.length} targets <24px, ${sc.targets.under44.length} <44px, ${sc.tips.hoverOnly.length} hover-only tips`);
  }
}
console.log("wrote", outFile);
