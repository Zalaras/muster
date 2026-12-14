import { describe, expect, it } from "vitest";
import { noteGlyphClass } from "./notesglyph";

describe("noteGlyphClass", () => {
  it.each([
    ["no note", null, "ng"],
    ["a note", "## Where I am", "ng has"],
    ["a blank-looking note kept verbatim", "  ", "ng has"],
  ])("%s", (_name, note, cls) => {
    expect(noteGlyphClass(note)).toBe(cls);
  });
});
