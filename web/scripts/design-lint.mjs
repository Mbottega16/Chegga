#!/usr/bin/env node
// Design lint: counts the things that made Chegga look machine-made, and fails
// when a count goes over its budget. Budgets only ever go down. The rules
// behind each count are in web/DESIGN.md.
//
//   node scripts/design-lint.mjs          # report + exit 1 when over budget
//   node scripts/design-lint.mjs --list   # also print every offending line

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(WEB, "src");
const LIST = process.argv.includes("--list");

export const BUDGET = {
  externalFonts: 0, // fonts load from this site only
  genericMono: 0, // `monospace` alone renders Courier on Windows
  emoji: 0, // icons come from icons.ts
  fontSizes: 0, // font sizes off the --fs-* scale (px glyph sizes excepted)
  rawHex: 21, // hex colors in CSS rules instead of tokens (lower it as you go)
  glows: 0, // colored halos
  gradients: 0, // CSS and canvas gradients: surfaces are flat
  blur: 0, // backdrop blur
  neon: 0, // the cyan / purple / pink set
  shadows: 10, // box-shadow declarations: state rings and one popover elevation
  offGrid: 0, // padding, margin and gap off the 4px grid (0-2px nudges excepted)
  radii: 0, // corner radius not from the two radius tokens (0, 50% excepted)
  capitals: 0, // uppercase labels
  slowMotion: 0, // 300ms or longer, endless, "transition: all", or overshoot
};

const files = readdirSync(SRC).map((f) => join(SRC, f));
const css = files.filter((f) => f.endsWith(".css"));
const ts = files.filter((f) => f.endsWith(".ts"));
// Lines between "design-lint: intro-start" and "design-lint: intro-end" are
// skipped: the owner chose to keep the full animated start-up intro (2026-12-07).
const read = (f) => {
  let skip = false;
  return readFileSync(f, "utf8").split(/\r?\n/).map((line) => {
    if (/design-lint: intro-start/.test(line)) skip = true;
    const out = skip ? "" : line;
    if (/design-lint: intro-end/.test(line)) skip = false;
    return out;
  });
};

const hits = Object.fromEntries(Object.keys(BUDGET).map((k) => [k, []]));
const add = (k, f, i, line) => hits[k].push(`${f.slice(WEB.length + 1)}:${i + 1}  ${line.trim().slice(0, 110)}`);

// Pictographs and the misc-symbols block, minus the chess pieces (U+2654–265F).
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{2653}\u{2660}-\u{26FF}]/u;
const GENERIC_MONO = /font-family[:=]\s*["']?monospace\b|JetBrains Mono/;
const EXTERNAL_FONTS = /fonts\.(googleapis|gstatic)\.com/;
const FONT_SIZE = /font-size:\s*([^;]+);?/;
const FONT_SHORTHAND = /\bfont:\s*(?:\d{3}\s+)?([\d.]+(?:rem|em))/;
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
const GRADIENT = /(linear|radial|conic)-gradient\(|create(Linear|Radial|Conic)Gradient\(/;
const BLUR = /backdrop-filter\s*:/;
const NEON = /#(22d3ee|a855f7|38bdf8|ec4899|c026d3|9333ea)\b/i;
const SHADOW = /(?<![\w-])box-shadow\s*:(?!\s*none)/;
const SPACING = /(?<![\w-])(?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?\s*:\s*([^;{}"]+)/g;
const RADIUS = /border(?:-[a-z]+)*-radius\s*:\s*([^;{}"]+)/g;
// A transition or animation of 300ms or more, one that never ends, a blanket
// "all", or a curve that overshoots. A real progress indicator says so with
// "design-lint: allow-loop".
const MOTION_DECL = /(?<![\w-])(transition|animation)(-duration)?\s*:\s*([^;{}"]+)/g;
const slow = (value) =>
  /\binfinite\b/.test(value) ||
  /^\s*all\b/.test(value) ||
  /cubic-bezier\([^)]*,\s*(1\.\d*[1-9]\d*|-\d*\.?\d+)\s*(,|\))/.test(value) ||
  value.split(",").some((part) => {
    const first = part.match(/(?<![\w.(-])(\d*\.?\d+)(ms|s)\b/); // the first time is the duration
    return !!first && Number(first[1]) * (first[2] === "s" ? 1000 : 1) >= 300;
  });
// A halo: zero offset, a blur of 3px or more, and a color that is not black.
const GLOW = /(box-shadow|text-shadow|drop-shadow)[^;]*(?:^|[:,(]|inset)\s*0 0 (?:[3-9]|[1-9]\d+)px\s+(?:-?\d+px\s+)?(?!rgba\(0, ?0, ?0|#000)(#|rgba?\(|var\(|color-mix)/;

for (const f of [...css, join(WEB, "index.html")]) {
  read(f).forEach((line, i) => {
    if (EXTERNAL_FONTS.test(line)) add("externalFonts", f, i, line);
    if (BLUR.test(line)) add("blur", f, i, line);
    if (SHADOW.test(line)) add("shadows", f, i, line);
    for (const m of line.matchAll(SPACING)) {
      const off = [...m[1].matchAll(/(?<![\w.])-?(\d*\.?\d+)px\b/g)].some((v) => Number(v[1]) > 2 && Number(v[1]) % 4 !== 0);
      if (off) add("offGrid", f, i, line);
    }
    for (const m of line.matchAll(RADIUS)) {
      const parts = m[1].replace("!important", "").trim().split(/\s+/);
      if (!parts.every((p) => /^(0|50%|inherit|\/|var\(--radius[\w-]*\))$/.test(p))) add("radii", f, i, line);
    }
    if (!/design-lint: allow-loop/.test(line)) {
      for (const m of line.matchAll(MOTION_DECL)) if (slow(m[3])) add("slowMotion", f, i, line);
    }
  });
}

for (const f of [...css, ...ts, join(WEB, "index.html")]) {
  read(f).forEach((line, i) => {
    if (GRADIENT.test(line)) add("gradients", f, i, line);
    if (NEON.test(line)) add("neon", f, i, line);
  });
}

for (const f of css) {
  read(f).forEach((line, i) => {
    if (GENERIC_MONO.test(line)) add("genericMono", f, i, line);
    if (/text-transform:\s*uppercase/.test(line)) add("capitals", f, i, line);
    const fs = line.match(FONT_SIZE);
    if (fs) {
      const v = fs[1].trim();
      const ok = /var\(--fs-|px|calc|clamp|min\(|max\(|inherit|^0$|\d(?<!r)em$|%/.test(v);
      if (!ok) add("fontSizes", f, i, line);
    }
    const sh = line.match(FONT_SHORTHAND);
    if (sh && sh[1].endsWith("rem")) add("fontSizes", f, i, line);
    // A custom-property definition is a token; any other hex is a raw color.
    if (!/^\s*--[\w-]+\s*:/.test(line) && HEX.test(line)) add("rawHex", f, i, line);
    HEX.lastIndex = 0;
    if (GLOW.test(line)) add("glows", f, i, line);
  });
}

for (const f of ts) {
  read(f).forEach((line, i) => {
    if (GENERIC_MONO.test(line)) add("genericMono", f, i, line);
    const allowed = /design-lint: allow-emoji/.test(line);
    if (EMOJI.test(line) && !allowed && !/^\s*(\/\/|\*)/.test(line)) add("emoji", f, i, line);
  });
}

let failed = false;
for (const [k, list] of Object.entries(hits)) {
  const over = list.length > BUDGET[k];
  if (over) failed = true;
  console.log(`${over ? "FAIL" : "ok  "}  ${k.padEnd(14)} ${String(list.length).padStart(4)} / ${BUDGET[k]}`);
  if (LIST || over) for (const h of list.slice(0, LIST ? Infinity : 15)) console.log(`        ${h}`);
}
process.exit(failed ? 1 : 0);
