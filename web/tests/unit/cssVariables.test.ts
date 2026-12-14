// A `var(--x)` with no definition and no fallback makes the whole declaration
// invalid, and the browser quietly falls back (a black fill on a dark chip, say).
// Every variable the CSS reads must be defined in CSS or set from the code.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath, not .pathname: on Windows .pathname is "/C:/..." and breaks readdirSync.
const SRC = fileURLToPath(new URL("../../src/", import.meta.url));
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

describe("css variables", () => {
  it("every var(--x) without a fallback is defined", () => {
    const missing = [...usedWithoutFallback(css)].filter((n) => !isDefined(n)).sort();
    expect(missing).toEqual([]);
  });

  it("the eight names that used to be undefined now follow an existing token", () => {
    for (const name of ["--bad", "--bg-surface", "--blunder", "--border-subtle", "--pill-color", "--text-muted", "--text-normal", "--text-strong"]) {
      expect(new RegExp(`^\\s*${name}:\\s*(var\\(--[\\w-]+\\)|#[0-9a-f]{6})`, "m").test(css), name).toBe(true);
    }
  });

  it("the check can tell a defined variable from an undefined one", () => {
    expect(isDefined("--panel")).toBe(true);
    expect(isDefined("--surely-not-a-real-variable")).toBe(false);
  });
});
