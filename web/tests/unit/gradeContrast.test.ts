// Grade colors on the boards a visitor gets without choosing one (task B1,
// WCAG 1.4.11 non-text contrast, 3:1). Each tier color is drawn on the board
// as a tint, a ring and an arrow. Where the color alone is too close to a
// square, the dark GRADE_EDGE drawn around it has to carry the shape, and the
// color has to stand clear of that edge.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { ALL_CLASSIFICATIONS, GRADE_EDGE, getClassColor, setColorblindPalette } from "../../src/classificationColors";
import { AUTO_LOOK } from "../../src/autoLook";
import { BOARD_THEMES } from "../../src/boardTheme";

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const BOARDS = Object.values(AUTO_LOOK).map((look) => BOARD_THEMES.find((t) => t.id === look.board)!);
const NEEDED = 3;

describe("contrast helper", () => {
  it("is 21 for black on white and 1 for a color on itself", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#4caf50", "#4caf50")).toBe(1);
  });
});

describe("grade edge", () => {
  it("is the same color in code and in style.css", () => {
    const css = readFileSync(new URL("../../src/style.css", import.meta.url), "utf8");
    expect(/--grade-edge:\s*(#[0-9a-f]{6})/i.exec(css)?.[1]?.toLowerCase()).toBe(GRADE_EDGE);
  });
});

describe("grade colors on the automatic boards", () => {
  it("covers the three looks", () => {
    expect(BOARDS.map((b) => b.id)).toEqual(["harbor", "meadow", "tan"]);
  });

  for (const colorblind of [false, true]) {
    for (const board of BOARDS) {
      for (const square of ["light", "dark"] as const) {
        it(`${colorblind ? "colour-blind" : "default"} palette on ${board.id} ${square} squares: shape readable`, () => {
          setColorblindPalette(colorblind);
          const bg = board[square];
          // The edge is what meets the board, so it must stand clear of every square.
          expect(contrast(GRADE_EDGE, bg), `edge vs ${bg}`).toBeGreaterThanOrEqual(NEEDED);
          for (const tier of ALL_CLASSIFICATIONS) {
            const color = getClassColor(tier);
            // ...and each color must stand clear of the edge it is drawn inside.
            expect(contrast(color, GRADE_EDGE), `${tier} ${color} vs edge`).toBeGreaterThanOrEqual(NEEDED);
          }
        });
      }
    }
  }
  setColorblindPalette(false);
});
