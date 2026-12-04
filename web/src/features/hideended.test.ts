import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendPrefsPatch } from "../api/prefs";
import { HIDE_ENDED_LABEL, SHOW_ENDED_LABEL, hideEndedEntry, revealEnded } from "./hideended";

vi.mock("../api/prefs", () => ({ sendPrefsPatch: vi.fn() }));

const send = vi.mocked(sendPrefsPatch);

beforeEach(() => send.mockReset());

describe("hideEndedEntry — the one Hide/Show ended menu item", () => {
  it("reads `Hide ended sessions` while ended sessions show, with no hint", () => {
    const entry = hideEndedEntry(false, 3, true);
    expect(entry).toMatchObject({ kind: "item", label: HIDE_ENDED_LABEL, disabled: false });
    expect("hint" in entry).toBe(false);
  });

  it("reads `Show ended sessions` with the hidden count as its hint while hidden", () => {
    expect(hideEndedEntry(true, 3, true)).toMatchObject({
      label: SHOW_ENDED_LABEL,
      hint: "3 hidden",
    });
  });

  it("is disabled while the daemon is down", () => {
    expect(hideEndedEntry(false, 0, false)).toMatchObject({ disabled: true });
  });

  it.each([
    [false, true],
    [true, false],
  ])(
    "selecting it with hideEnded=%s patches hideEnded=%s (the echo, not the click, changes the view)",
    (hidden, want) => {
      const entry = hideEndedEntry(hidden, 0, true);
      if (entry.kind !== "item") throw new Error("not an item");
      entry.onSelect();
      expect(send).toHaveBeenCalledExactlyOnceWith({ hideEnded: want });
    },
  );
});

describe("revealEnded — the reveal line's Show", () => {
  it("patches hideEnded=false", () => {
    revealEnded();
    expect(send).toHaveBeenCalledExactlyOnceWith({ hideEnded: false });
  });
});
