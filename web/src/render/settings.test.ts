import { describe, expect, it } from "vitest";
import { isDensity, isRailActivity } from "../protocol/prefs";
import { isThemeChoice } from "../theme";
import { adjacentTab, radioChoice } from "./settings";

// A radio's `change` hands its choice on only when it is the checked one and its value is one
// the guard knows. It fires at once (no Save); the checked state itself only ever follows the
// prefs broadcast (kb:adr/theme-pref-follows-claude-until-picked).
describe("radioChoice", () => {
  it.each([
    ["theme", isThemeChoice, "dark", "dark"],
    ["rail activity", isRailActivity, "prompt", "prompt"],
    ["density", isDensity, "3x2", "3x2"],
  ])("returns the checked %s radio's value", (_name, guard, value, want) => {
    expect(radioChoice(true, value, guard)).toBe(want);
  });

  it.each([
    ["an unchecked radio", false, "dark", isThemeChoice],
    ["a value that is not a theme", true, "sepia", isThemeChoice],
    ["a value that is not a rail activity", true, "dark", isRailActivity],
    ["a value that is not a density", true, "5x5", isDensity],
    ["an unchecked density", false, "3x2", isDensity],
  ])("returns null for %s", (_name, checked, value, guard) => {
    expect(radioChoice(checked, value, guard)).toBeNull();
  });
});

describe("adjacentTab — the roving-tabindex arrow keys wrap around", () => {
  it.each([
    ["ArrowRight", 0, 2, 1],
    ["ArrowRight", 1, 2, 0],
    ["ArrowLeft", 1, 2, 0],
    ["ArrowLeft", 0, 2, 1],
  ])("%s from %i of %i goes to %i", (key, index, count, want) => {
    expect(adjacentTab(index, key, count)).toBe(want);
  });

  it.each(["Enter", "ArrowDown", "Home", "a"])("ignores %s", (key) => {
    expect(adjacentTab(0, key, 2)).toBeNull();
  });
});
