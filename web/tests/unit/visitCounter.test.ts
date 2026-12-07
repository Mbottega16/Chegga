// The site counts visits with its own GoatCounter site only. Another
// project's code (e.g. Atlas's "atlas") must never appear here.
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

describe("visit counter", () => {
  it("loads GoatCounter once, with Chegga's own code", () => {
    const codes = [...html.matchAll(/data-goatcounter="https:\/\/([a-z0-9-]+)\.goatcounter\.com\/count"/g)].map((m) => m[1]);
    expect(codes).toEqual(["chegga"]);
    expect(html.match(/gc\.zgo\.at\/count\.js/g)).toHaveLength(1);
  });

  it("never uses another project's counter", () => {
    expect(html).not.toMatch(/atlas\.goatcounter|goatcounter[^"]*atlas/i);
  });
});
