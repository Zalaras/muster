import { describe, expect, it } from "vitest";
import { chooseTerminal, chooseView, shownView, toggleView } from "./viewstate";

describe("shownView", () => {
  it.each([
    ["focus", false, "focus"],
    ["tiles", false, "tiles"],
    ["focus", true, "terminal"],
    ["tiles", true, "terminal"],
  ] as const)("persisted %s, terminal %s shows %s", (persisted, terminal, expected) => {
    expect(shownView(persisted, terminal)).toBe(expected);
  });
});

describe("chooseTerminal", () => {
  it("shows Terminal and sends no prefs change", () => {
    expect(chooseTerminal()).toEqual({ terminal: true, patch: null });
  });
});

describe("chooseView", () => {
  it.each([
    ["focus", "focus", null],
    ["tiles", "tiles", null],
    ["focus", "tiles", "tiles"],
    ["tiles", "focus", "focus"],
  ] as const)("persisted %s, choose %s patches %s", (persisted, view, patch) => {
    expect(chooseView(persisted, view)).toEqual({ terminal: false, patch });
  });
});

describe("toggleView", () => {
  it.each([
    ["focus", true],
    ["tiles", true],
  ] as const)("from Terminal returns to persisted %s with no patch", (persisted, terminal) => {
    expect(toggleView(persisted, terminal)).toEqual({ terminal: false, patch: null });
  });

  it.each([
    ["focus", "tiles"],
    ["tiles", "focus"],
  ] as const)("outside Terminal flips %s to %s", (persisted, patch) => {
    expect(toggleView(persisted, false)).toEqual({ terminal: false, patch });
  });
});
