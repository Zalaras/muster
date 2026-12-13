import { describe, expect, it } from "vitest";
import { tipAction } from "./hovertip";

describe("tipAction", () => {
  const key = JSON.stringify({ a: 1, b: 2 });
  it.each([
    { name: "equal model", next: { a: 1, b: 2 }, want: "keep" },
    { name: "changed model", next: { a: 1, b: 3 }, want: "rebuild" },
    { name: "same fields in another key order", next: { b: 2, a: 1 }, want: "rebuild" },
  ])("$name", ({ next, want }) => {
    expect(tipAction(key, next)).toBe(want);
  });
});
