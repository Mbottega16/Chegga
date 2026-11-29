// Counts the design faults that can be counted, and fails above each budget.
// Budgets are today's numbers (or zero): they may go down, never up.
// Rules: web/DESIGN.md.
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const src = readdirSync(new URL("src/", root));
const css = src.filter((f) => f.endsWith(".css")).map((f) => read(`src/${f}`)).join("\n");
const code = [...src.map((f) => read(`src/${f}`)), read("index.html")].join("\n");

const SCALE = new Set(["0", "0.75rem", "0.8125rem", "0.875rem", "1rem", "1.125rem", "1.375rem", "1.75rem"]);
const offScale = [...css.matchAll(/font-size:\s*(\d*\.?\d+(?:rem|px)?)\s*[;!}]/g)]
  .map((m) => m[1])
  .filter((v) => !SCALE.has(v) && !(v.endsWith("px") && parseFloat(v) > 32));

const checks = [
  ["external font hosts", (code.match(/fonts\.(googleapis|gstatic)\.com/g) ?? []).length, 0],
  ["generic monospace font-family", (code.match(/font-family:\s*monospace/g) ?? []).length, 0],
  ["font sizes off the seven-step scale", offScale.length, 0],
  ["distinct hex colours in CSS", new Set(css.match(/#[0-9a-fA-F]{6}\b/g)?.map((c) => c.toLowerCase())).size, null],
];

let failed = false;
for (const [name, count, budget] of checks) {
  const over = budget !== null && count > budget;
  failed ||= over;
  console.log(`${over ? "FAIL" : "ok  "} ${name}: ${count}${budget === null ? " (reported only)" : ` (budget ${budget})`}`);
}
process.exit(failed ? 1 : 0);
