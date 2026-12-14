import { describe, expect, it } from "vitest";
import { SPONSOR, adBodyMarkup, adSlotMarkup, isUsableSponsor } from "../../src/adSlot";

describe("ad space", () => {
  it("ships with no sponsor, and then renders nothing at all", () => {
    expect(SPONSOR).toBeNull();
    expect(adBodyMarkup(SPONSOR)).toBe("");
    for (const p of ["rail", "dock", "panel"] as const) expect(adSlotMarkup(p)).toBe("");
  });

  it("shows a sponsor as a plain link, marked sponsored, with a self-hosted picture", () => {
    const html = adBodyMarkup({ name: "Board Shop", href: "https://example.com/boards", image: "/sponsors/board.png", line: "Wooden sets" });
    expect(html).toContain('href="https://example.com/boards"');
    expect(html).toContain('rel="sponsored noopener noreferrer"');
    expect(html).toContain('src="/sponsors/board.png"');
    expect(html).toContain("Wooden sets");
  });

  it("refuses a sponsor that would load from another site or is not https", () => {
    expect(isUsableSponsor({ name: "X", href: "http://example.com" })).toBe(false);
    expect(isUsableSponsor({ name: "X", href: "javascript:alert(1)" })).toBe(false);
    expect(isUsableSponsor({ name: "X", href: "https://example.com", image: "https://cdn.example.com/a.png" })).toBe(false);
    expect(isUsableSponsor({ name: " ", href: "https://example.com" })).toBe(false);
    expect(isUsableSponsor({ name: "X", href: "https://example.com" })).toBe(true);
    expect(adBodyMarkup({ name: "X", href: "http://example.com" })).toBe("");
    expect(adSlotMarkup("rail", { name: "X", href: "http://example.com" })).toBe("");
  });

  it("escapes sponsor text", () => {
    const html = adBodyMarkup({ name: '<b>"Hi"</b>', href: "https://example.com" });
    expect(html).toContain("&lt;b&gt;&quot;Hi&quot;&lt;/b&gt;");
    expect(html).not.toContain("<b>");
  });

  it("labels each slot and ties its fold button to its body", () => {
    for (const p of ["rail", "panel"] as const) {
      const html = adSlotMarkup(p, { name: "X", href: "https://example.com" });
      expect(html).toContain(`data-ad-slot="${p}"`);
      expect(html).toContain("Sponsored");
      expect(html).toContain(`aria-controls="ad-slot-${p}-body"`);
      expect(html).toContain(`id="ad-slot-${p}-body"`);
    }
  });
});
