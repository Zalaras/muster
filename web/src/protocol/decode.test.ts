import { describe, expect, it } from "vitest";
import { asInteger, isNullableString, parseDefaulted } from "./decode";

describe("asInteger (a wire id or count that must be a whole number)", () => {
  it.each([
    ["zero", 0, 0],
    ["a positive integer", 7, 7],
    ["a negative integer", -3, -3],
    ["a whole number written with a fraction part", 4.0, 4],
    ["the largest safe integer", Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  ])("%s is kept", (_name, value, expected) => {
    expect(asInteger(value)).toBe(expected);
  });

  it.each([
    ["a fraction", 1.5],
    ["a tiny fraction", 0.1],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["negative Infinity", Number.NEGATIVE_INFINITY],
    ["a numeric string", "3"],
    ["a boolean", true],
    ["null", null],
    ["undefined", undefined],
    ["an object", { id: 3 }],
    ["an array", [3]],
  ])("%s is null", (_name, value) => {
    expect(asInteger(value)).toBeNull();
  });
});

describe("isNullableString (an optional wire string: null or a string)", () => {
  it.each([
    ["a string", "x", true],
    ["the empty string", "", true],
    ["null", null, true],
    ["undefined (absent)", undefined, false],
    ["a number", 1, false],
    ["an object", {}, false],
    ["a boolean", false, false],
  ])("%s -> %s", (_name, value, want) => {
    expect(isNullableString(value)).toBe(want);
  });
});

describe("parseDefaulted (an optional wire field: absent takes the default, present must pass the guard)", () => {
  const isNum = (v: unknown): v is number => typeof v === "number";

  it.each([
    ["absent takes the fallback", undefined, 5, 5],
    ["a valid value wins over the fallback", 7, 5, 7],
    ["a wrong type is rejected, not defaulted", "7", 5, null],
    ["null is rejected, not defaulted", null, 5, null],
  ])("%s", (_n, raw, fallback, want) => {
    expect(parseDefaulted(raw, fallback, isNum)).toBe(want);
  });

  it("a fallback that fails the guard is rejected too", () => {
    expect(parseDefaulted(undefined, "x" as unknown as number, isNum)).toBeNull();
  });
});
