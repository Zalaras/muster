// `checkRadioValue` is the "sync a radio group from external state" idiom shared by
// `features/launch.ts` and `render/settings.ts`. Both callers already exercise it
// indirectly (render/settings.test.ts's "setChecked" describe block); this file covers
// the helper itself directly, including the no-match/matched-return-value cases neither
// caller's own test bothers asserting on.
import { describe, expect, it } from "vitest";
import { checkRadioValue, isShown, lowestShownBottom } from "./dom";

function fakeRadio(value: string, checked = false): HTMLInputElement {
  // unit-lint: seam a plain record into a pure helper typed wider than it reads
  return { value, checked } as unknown as HTMLInputElement;
}

describe("checkRadioValue", () => {
  it("checks exactly the radio whose value matches, unchecking every other one", () => {
    const radios = [fakeRadio("a", true), fakeRadio("b"), fakeRadio("c", true)];
    checkRadioValue(radios, "b");
    expect(radios.map((r) => r.checked)).toEqual([false, true, false]);
  });

  it("unchecks every radio when none match, and returns false", () => {
    const radios = [fakeRadio("a", true), fakeRadio("b", true)];
    const matched = checkRadioValue(radios, "z");
    expect(radios.every((r) => !r.checked)).toBe(true);
    expect(matched).toBe(false);
  });

  it("returns true when a radio matched", () => {
    const radios = [fakeRadio("a"), fakeRadio("b")];
    expect(checkRadioValue(radios, "b")).toBe(true);
  });

  it("is a no-op on an empty radio list, returning false", () => {
    expect(checkRadioValue([], "anything")).toBe(false);
  });
});

function fakeBox(opts: { hidden?: boolean; rects?: number; bottom?: number }): HTMLElement {
  return {
    hidden: opts.hidden ?? false,
    getClientRects: () => new Array(opts.rects ?? 1).fill({}),
    getBoundingClientRect: () => ({ bottom: opts.bottom ?? 0 }),
    // unit-lint: seam a plain record into a pure helper typed wider than it reads
  } as unknown as HTMLElement;
}

describe("isShown", () => {
  it.each([
    ["laid out", { rects: 1 }, true],
    ["hidden attribute", { hidden: true, rects: 1 }, false],
    ["display none (no client rects)", { rects: 0 }, false],
  ])("%s", (_name, opts, want) => {
    expect(isShown(fakeBox(opts))).toBe(want);
  });
});

describe("lowestShownBottom", () => {
  it("returns the floor with no elements or none shown", () => {
    expect(lowestShownBottom([], 12)).toBe(12);
    expect(lowestShownBottom([fakeBox({ rects: 0, bottom: 99 })], 12)).toBe(12);
  });

  it("returns the lowest bottom among shown elements, ignoring hidden ones", () => {
    const els = [
      fakeBox({ bottom: 40 }),
      fakeBox({ bottom: 90, hidden: true }),
      fakeBox({ bottom: 70 }),
    ];
    expect(lowestShownBottom(els, 0)).toBe(70);
  });

  it("never returns less than the floor", () => {
    expect(lowestShownBottom([fakeBox({ bottom: 10 })], 52)).toBe(52);
  });
});
