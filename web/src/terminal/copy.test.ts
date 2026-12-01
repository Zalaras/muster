import { describe, expect, it, vi } from "vitest";
import { copySelection, selectionToCopy } from "./copy";

describe("selectionToCopy", () => {
  it.each([
    ["", null],
    ["   ", null],
    ["\n\t ", null],
    ["hi", "hi"],
    ["  hi  ", "  hi  "],
  ])("%j -> %j", (input, expected) => {
    expect(selectionToCopy(input)).toBe(expected);
  });
});

describe("copySelection", () => {
  it("writes the text and then reports Copied", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const copied = vi.fn();
    await copySelection("abc", write, copied);
    expect(write).toHaveBeenCalledWith("abc");
    expect(copied).toHaveBeenCalledTimes(1);
  });

  it.each(["", "  \n"])("copies nothing for %j", async (sel) => {
    const write = vi.fn();
    const copied = vi.fn();
    await copySelection(sel, write, copied);
    expect(write).not.toHaveBeenCalled();
    expect(copied).not.toHaveBeenCalled();
  });

  it("shows no notice and does not throw when the clipboard refuses", async () => {
    const copied = vi.fn();
    await expect(
      copySelection("abc", () => Promise.reject(new Error("denied")), copied),
    ).resolves.toBeUndefined();
    expect(copied).not.toHaveBeenCalled();
  });
});
