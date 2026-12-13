import { describe, expect, it } from "vitest";
import { lastPinnedSessionId } from "./sessions";

const s = (id: number, pinned: boolean) => ({ id, pinned });

describe("lastPinnedSessionId", () => {
  it.each([
    { name: "an empty list", sessions: [], want: undefined },
    { name: "none pinned", sessions: [s(1, false), s(2, false)], want: undefined },
    { name: "one pinned", sessions: [s(1, false), s(2, true), s(3, false)], want: 2 },
    {
      name: "several pinned: the last in list order, not the highest id",
      sessions: [s(9, true), s(2, true), s(5, false)],
      want: 2,
    },
    {
      name: "pinned first, then unpinned",
      sessions: [s(4, true), s(1, false), s(3, false)],
      want: 4,
    },
  ])("$name", ({ sessions, want }) => {
    expect(lastPinnedSessionId(sessions)).toBe(want);
  });
});
