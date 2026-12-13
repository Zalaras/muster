import { describe, expect, it } from "vitest";
import { anchoredPosition, pointPosition, type Box, type PlacementOptions } from "./anchored";

// Viewport 1000 x 800. EDGE_GAP is 8 and ANCHOR_GAP is 4 in anchored.ts; the expectations below
// are worked from those two numbers, so a changed gap shows up here.
const VIEWPORT = { width: 1000, height: 800 };

const box = (left: number, right: number, top: number, bottom: number): Box => ({
  left,
  right,
  top,
  bottom,
});

type Case = [string, Box, [number, number], PlacementOptions | undefined, [number, number]];

describe("anchoredPosition", () => {
  it.each<Case>([
    [
      "under the anchor, left edges aligned, 4px gap",
      box(300, 340, 100, 120),
      [200, 100],
      undefined,
      [300, 124],
    ],
    // below = 764, 764 + 100 > 800 - 8, so the panel sits above: 740 - 4 - 100.
    [
      "flips above when below would run past the bottom edge",
      box(300, 340, 740, 760),
      [200, 100],
      undefined,
      [300, 636],
    ],
    // below = 692, 692 + 100 = 792 = 800 - 8: fits.
    [
      "stays below when the panel ends exactly at the bottom margin",
      box(300, 340, 670, 688),
      [200, 100],
      undefined,
      [300, 692],
    ],
    [
      "a flipped panel never starts above the top margin",
      box(300, 340, 20, 40),
      [200, 790],
      undefined,
      [300, 8],
    ],
    [
      "past the right edge: clamps inside the right margin (1000 - 220 - 8)",
      box(900, 940, 100, 120),
      [220, 100],
      undefined,
      [772, 124],
    ],
    [
      "past the right edge with alignRight: right edges line up (940 - 220)",
      box(900, 940, 100, 120),
      [220, 100],
      { alignRight: true },
      [720, 124],
    ],
    [
      "alignRight is ignored while the panel fits",
      box(300, 340, 100, 120),
      [200, 100],
      { alignRight: true },
      [300, 124],
    ],
    [
      "keeps the left edge inside the left margin",
      box(2, 30, 100, 120),
      [200, 100],
      undefined,
      [8, 124],
    ],
    // Overflows right (10 + 990 > 992); right-aligned it would start at 20 - 990, so the clamp holds it at 8.
    [
      "alignRight cannot push past the left margin",
      box(10, 20, 100, 120),
      [990, 100],
      { alignRight: true },
      [8, 124],
    ],
  ])("%s", (_name, anchor, [width, height], options, [left, top]) => {
    expect(anchoredPosition(anchor, { width, height }, VIEWPORT, options)).toEqual({ left, top });
  });
});

describe("pointPosition", () => {
  it.each<[string, [number, number], [number, number], [number, number]]>([
    ["at the point when it fits", [300, 200], [200, 100], [300, 200]],
    ["pulled in from the right and bottom margins", [950, 780], [200, 100], [792, 692]],
    ["kept inside the left and top margins", [-5, 2], [200, 100], [8, 8]],
    ["a panel wider than the viewport starts at the margin", [300, 200], [2000, 100], [8, 200]],
  ])("%s", (_name, [x, y], [width, height], [left, top]) => {
    expect(pointPosition({ x, y }, { width, height }, VIEWPORT)).toEqual({ left, top });
  });
});
