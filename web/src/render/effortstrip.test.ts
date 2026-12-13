import { describe, expect, it } from "vitest";
import type { EffortStripPart } from "../sessions/effort";
import { effortStripSignature } from "./effortstrip";

// renderEffortStrip rewrites the sentence only when this signature changes, so the Dismiss
// button beside it keeps its node across the render tick.
describe("effort — effortStripSignature", () => {
  const clamp: EffortStripPart[] = [
    { text: "Asked for ", bold: false },
    { text: "max", bold: true },
    { text: " — Opus 4.5 started at ", bold: false },
    { text: "high", bold: true },
    { text: ".", bold: false },
  ];
  const withHigh = (change: Partial<EffortStripPart>) =>
    clamp.map((part) => (part.text === "high" ? { ...part, ...change } : part));

  it.each([
    ["equal for an equal copy", clamp.map((part) => ({ ...part })), true],
    ["differs for another text", withHigh({ text: "medium" }), false],
    ["differs for another bold flag", withHigh({ bold: false }), false],
  ])("%s", (_name, other, equal) => {
    expect(effortStripSignature(other) === effortStripSignature(clamp)).toBe(equal);
  });
});
