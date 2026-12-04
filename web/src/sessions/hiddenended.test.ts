import { describe, expect, it } from "vitest";
import {
  hiddenEndedCount,
  keepIdFor,
  hiddenEndedText,
  isHiddenEnded,
  withoutHiddenEnded,
} from "./hiddenended";
import { makeSession } from "./testfixtures";

const live = makeSession({ id: 1 });
const ended = makeSession({ id: 2, alive: false });
const ended2 = makeSession({ id: 3, alive: false });

describe("isHiddenEnded", () => {
  it.each([
    ["ended, pref on", ended, true, null, true],
    ["ended, pref off", ended, false, null, false],
    ["live, pref on", live, true, null, false],
    ["ended but the kept one", ended, true, 2, false],
    ["ended, a different id kept", ended, true, 1, true],
  ])("%s", (_n, session, hide, keep, want) => {
    expect(isHiddenEnded(session, hide, keep)).toBe(want);
  });
});

describe("withoutHiddenEnded / hiddenEndedCount", () => {
  const all = [ended, live, ended2];

  it("drops every ended session under the pref, order kept", () => {
    expect(withoutHiddenEnded(all, true, null).map((s) => s.id)).toEqual([1]);
  });

  it("keeps everything with the pref off", () => {
    expect(withoutHiddenEnded(all, false, null).map((s) => s.id)).toEqual([2, 1, 3]);
  });

  it("keeps the focused ended session on screen", () => {
    expect(withoutHiddenEnded(all, true, 3).map((s) => s.id)).toEqual([1, 3]);
  });

  it.each([
    [true, null, 2],
    [true, 2, 1],
    [false, null, 0],
  ])("hide=%s keep=%s counts %i", (hide, keep, want) => {
    expect(hiddenEndedCount(all, hide, keep)).toBe(want);
  });

  it("counts nothing for no sessions", () => {
    expect(hiddenEndedCount([], true, null)).toBe(0);
  });

  it("does not mutate its input", () => {
    const input = [ended, live];
    withoutHiddenEnded(input, true, null);
    expect(input).toHaveLength(2);
  });
});

describe("hiddenEndedText", () => {
  it.each([
    [0, "0 ended hidden"],
    [3, "3 ended hidden"],
  ])("%i reads %s", (n, want) => {
    expect(hiddenEndedText(n)).toBe(want);
  });
});

describe("keepIdFor", () => {
  it.each([
    ["focus keeps the focused id", "focus", 5, 5],
    ["focus with nothing focused keeps none", "focus", null, null],
    ["tiles keeps none", "tiles", 5, null],
  ] as const)("%s", (_n, view, focusedId, want) => {
    expect(keepIdFor({ view, focusedId })).toBe(want);
  });
});
