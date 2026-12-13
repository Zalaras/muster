import { describe, expect, it } from "vitest";
import { pastHeadText } from "./launchpast";

// design-system §6 honesty rules: no count while it isn't known, never a fabricated "· 0".
describe("pastHeadText", () => {
  it.each([
    ["omits the count while unknown (loading/error)", null, "Claude sessions in muster"],
    ["includes a zero count once the fetch has landed", 0, "Claude sessions in muster · 0"],
    ["includes a positive count", 3, "Claude sessions in muster · 3"],
  ])("%s", (_name, count, want) => {
    expect(pastHeadText("muster", count)).toBe(want);
  });
});
