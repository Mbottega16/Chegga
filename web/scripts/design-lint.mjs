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
  rawHex: 92, // hex colors in CSS rules instead of tokens (2026-11-27 count; lower it as you go)
  glows: 5, // colored halos; only the juice.ts celebration flashes keep one
};

const files = readdirSync(SRC).map((f) => join(SRC, f));
const css = files.filter((f) => f.endsWith(".css"));
const ts = files.filter((f) => f.endsWith(".ts"));
const read = (f) => readFileSync(f, "utf8").split(/\r?\n/);

const hits = { externalFonts: [], genericMono: [], emoji: [], fontSizes: [], rawHex: [], glows: [] };
const add = (k, f, i, line) => hits[k].push(`${f.slice(WEB.length + 1)}:${i + 1}  ${line.trim().slice(0, 110)}`);

// Pictographs and the misc-symbols block, minus the chess pieces (U+2654–265F).
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{2653}\u{2660}-\u{26FF}]/u;
const GENERIC_MONO = /font-family[:=]\s*["']?monospace\b|JetBrains Mono/;
const EXTERNAL_FONTS = /fonts\.(googleapis|gstatic)\.com/;
const FONT_SIZE = /font-size:\s*([^;]+);?/;
const FONT_SHORTHAND = /\bfont:\s*(?:\d{3}\s+)?([\d.]+(?:rem|em))/;
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
// A halo: zero offset, a blur of 3px or more, and a color that is not black.
const GLOW = /(box-shadow|text-shadow|drop-shadow)[^;]*(?:^|[:,(]|inset)\s*0 0 (?:[3-9]|[1-9]\d+)px\s+(?:-?\d+px\s+)?(?!rgba\(0, ?0, ?0|#000)(#|rgba?\(|var\(|color-mix)/;

for (const f of [...css, join(WEB, "index.html")]) {
  read(f).forEach((line, i) => {
    if (EXTERNAL_FONTS.test(line)) add("externalFonts", f, i, line);
  });
}

for (const f of css) {
  read(f).forEach((line, i) => {
    if (GENERIC_MONO.test(line)) add("genericMono", f, i, line);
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
