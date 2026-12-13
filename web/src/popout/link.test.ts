import { describe, expect, it } from "vitest";
import {
  docPopoutUrl,
  notePopoutUrl,
  parseNoteQuery,
  parseSessionParam,
  parseStandaloneQuery,
} from "./link";

const search = (url: string) => url.slice(url.indexOf("?"));

describe("pop-out links round-trip through their page's parse", () => {
  it.each([
    [
      "a doc link, path with / space and &",
      () => parseStandaloneQuery(search(docPopoutUrl(7, "a b/c&d.md"))),
      { sessionId: 7, path: "a b/c&d.md" },
    ],
    ["a note link", () => parseNoteQuery(search(notePopoutUrl(42))), 42],
  ])("%s", (_label, parse, expected) => {
    expect(parse()).toEqual(expected);
  });

  it("a doc page without a path carries null", () => {
    expect(parseStandaloneQuery("?session=3")).toEqual({ sessionId: 3, path: null });
  });
});

describe("parseSessionParam", () => {
  it.each<[string, string, number | null]>([
    ["a bare integer", "?session=12", 12],
    ["zero", "?session=0", 0],
    ["no query", "", null],
    ["missing session", "?other=1", null],
    ["empty", "?session=", null],
    ["negative", "?session=-3", null],
    ["fractional", "?session=1.5", null],
    ["non-numeric", "?session=abc", null],
    ["trailing junk", "?session=12x", null],
    ["signed", "?session=%2B4", null],
  ])("%s", (_label, query, expected) => {
    expect(parseSessionParam(new URLSearchParams(query))).toBe(expected);
  });
});
