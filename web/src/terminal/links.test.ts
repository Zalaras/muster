import { describe, expect, it } from "vitest";
import { findPathLinks, isOpenableUrl, linkHint, openPathNotice, stripLineSuffix } from "./links";

describe("stripLineSuffix", () => {
  it.each([
    ["/a/b.ts:12", "/a/b.ts"],
    ["/a/b.ts:12:3", "/a/b.ts"],
    ["~/x:1:2", "~/x"],
    ["/a/b.ts", "/a/b.ts"],
    ["/a/b.ts:1:2:3", "/a/b.ts:1"],
    ["/a/b:c", "/a/b:c"],
  ])("%s -> %s", (input, expected) => {
    expect(stripLineSuffix(input)).toBe(expected);
  });
});

describe("isOpenableUrl", () => {
  it.each([
    ["http://localhost:3000", true],
    ["https://example.com/a?b=1", true],
    ["file:///etc/passwd", false],
    ["javascript:alert(1)", false],
    ["ftp://x.com", false],
    ["mailto:a@b.c", false],
    ["not a url", false],
    ["", false],
  ])("%s -> %s", (uri, expected) => {
    expect(isOpenableUrl(uri)).toBe(expected);
  });
});

describe("findPathLinks", () => {
  it("finds an absolute path with its range", () => {
    const line = "see /usr/local/bin now";
    const [m] = findPathLinks(line);
    expect(m).toEqual({ start: 4, end: 18, text: "/usr/local/bin", path: "/usr/local/bin" });
    expect(line.slice(m!.start, m!.end)).toBe(m!.text);
  });

  it("finds a home path and drops :line:col from path but keeps it in text", () => {
    const [m] = findPathLinks("at ~/Library:12:3");
    expect(m).toMatchObject({ text: "~/Library:12:3", path: "~/Library" });
  });

  it("trims trailing punctuation", () => {
    const [m] = findPathLinks("open (/tmp/a.txt).");
    expect(m?.text).toBe("/tmp/a.txt");
  });

  it("finds several paths in one line", () => {
    expect(findPathLinks("cp /a/b ~/c").map((m) => m.path)).toEqual(["/a/b", "~/c"]);
  });

  it.each([
    ["a lone slash", "ls /"],
    ["a lone tilde-slash", "cd ~/"],
    ["a relative path", "cat src/main.ts ./x ../y"],
    ["a bare tilde", "cd ~"],
    ["a double-slash start", "echo //foo"],
    ["~user form", "~bob/x"],
    ["a mid-word slash", "and/or"],
    ["empty text", ""],
  ])("does not match %s", (_name, line) => {
    expect(findPathLinks(line)).toEqual([]);
  });

  it("does not match a path inside a URL", () => {
    expect(findPathLinks("see https://example.com/a/b and http://x/y")).toEqual([]);
  });

  it("matches a path after a URL on the same line", () => {
    expect(findPathLinks("https://e.com/a then /tmp/z").map((m) => m.path)).toEqual(["/tmp/z"]);
  });
});

describe("linkHint and openPathNotice", () => {
  it("hint reads ⌘-click to open <text>", () => {
    expect(linkHint("https://a.b")).toBe("⌘-click to open https://a.b");
  });

  it.each([
    ["opened", "Opened /x"],
    ["revealed", "Shown in Finder /x"],
    ["failed", "Could not open /x"],
  ] as const)("%s", (outcome, text) => {
    expect(openPathNotice(outcome, "/x")).toBe(text);
  });
});
