// A `var(--x)` with no definition and no fallback makes the whole declaration
// invalid, and the browser quietly falls back (a black fill on a dark chip, say).
// Every variable the CSS reads must be defined in CSS or set from the code.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../../src/", import.meta.url).pathname;
const files = readdirSync(SRC);
const read = (f: string) => readFileSync(join(SRC, f), "utf8");
const css = files.filter((f) => f.endsWith(".css")).map(read).join("\n");
const code = files.filter((f) => f.endsWith(".ts")).map(read).join("\n");

/** Variables read with no fallback: `var(--x)` and not `var(--x, …)`. */
function usedWithoutFallback(source: string): Set<string> {
  const used = new Set<string>();
  for (const m of source.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) used.add(m[1]);
  return used;
}

/** Defined in a stylesheet (`--x:`), or named in the code, which sets it with
 * setProperty or an inline style. */
function isDefined(name: string): boolean {
  const escaped = name.replace(/[-]/g, "\\-");
  return new RegExp(`(^|[\\s;{])${escaped}\\s*:`, "m").test(css) || new RegExp(`${escaped}\\s*[:"'\`]`).test(code);
}

// Undefined on main before this test existed. Defining them changes how
// those elements look (pills, cards, rules today render with no color), so
// it is the owner's call; the guard only stops new ones. Delete a name here
// when it gets defined; the second test fails if one is left behind.
const KNOWN_UNDEFINED = [
  "--bad", // .chip-clock-dot.clock-panic
  "--bg-surface", // .dna-pill, .profile-mirror-card
  "--blunder", // .opening-leak-badge, profileView.ts win tone
  "--border-subtle", // .post-game-actions, .shortcuts-header, .dna-pill, .profile-mirror-card
  "--pill-color", // .move-pixel-pill
  "--text-muted", // .leak-count
  "--text-normal", // .dna-pill, .habit-tilt-pill
  "--text-strong", // .leak-name
];

describe("css variables", () => {
  it("every var(--x) without a fallback is defined, except the known list", () => {
    const missing = [...usedWithoutFallback(css)].filter((n) => !isDefined(n) && !KNOWN_UNDEFINED.includes(n)).sort();
    expect(missing).toEqual([]);
  });

  it("the known list holds only variables that are still undefined", () => {
    expect(KNOWN_UNDEFINED.filter(isDefined)).toEqual([]);
  });

  it("the check can tell a defined variable from an undefined one", () => {
    expect(isDefined("--panel")).toBe(true);
    expect(isDefined("--surely-not-a-real-variable")).toBe(false);
  });
});
