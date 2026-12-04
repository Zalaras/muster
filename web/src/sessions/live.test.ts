import { describe, expect, it } from "vitest";
import type { Session } from "../protocol/session";
import {
  bringIn,
  densityCount,
  dropEndedFromGrid,
  fillGrid,
  moveTile,
  pruneGrid,
  resizeGrid,
  resolveActive,
  visibleIds,
} from "./live";
import { makeSession as sharedSession } from "./testfixtures";

// All sessions share the state "idle" with strictly increasing `stateSince`, so sort.ts's
// tiebreak makes the attention order exactly ascending id.
function makeSession(id: number, alive = true): Session {
  const at = `2026-08-22T00:00:${String(id).padStart(2, "0")}Z`;
  return sharedSession({ id, stateSince: at, createdAt: at, alive });
}

function sessions(ids: number[]): Session[] {
  return ids.map((id) => makeSession(id));
}

describe("densityCount", () => {
  it.each([
    ["2x2", 4],
    ["3x2", 6],
  ] as const)("%s is %i", (density, n) => {
    expect(densityCount(density)).toBe(n);
  });
});

describe("fillGrid — a tab's first fill, live members in attention order up to the limit", () => {
  it.each([
    ["takes the top N", [4, 1, 3, 2, 5, 6, 7], 4, [1, 2, 3, 4]],
    ["takes six for a 3x2 limit", [1, 2, 3, 4, 5, 6, 7, 8], 6, [1, 2, 3, 4, 5, 6]],
    ["fewer members than the limit", [3, 1], 4, [1, 3]],
    ["no members", [], 4, []],
  ])("%s", (_name, ids, limit, want) => {
    expect(fillGrid(sessions(ids), limit)).toEqual(want);
  });

  it("never admits an ended session", () => {
    const members = [makeSession(1, false), makeSession(2), makeSession(3, false), makeSession(4)];
    expect(fillGrid(members, 4)).toEqual([2, 4]);
  });
});

describe("pruneGrid — drops ids no longer among the members, order kept", () => {
  it.each([
    ["all still members", [3, 1, 2], [1, 2, 3], [3, 1, 2]],
    ["one removed", [3, 1, 2], [1, 3], [3, 1]],
    ["none left", [1, 2], [], []],
  ])("%s", (_name, grid, members, want) => {
    expect(pruneGrid(grid, sessions(members))).toEqual(want);
  });

  it("keeps an ended member (an ended tile stays until swapped)", () => {
    expect(pruneGrid([1, 2], [makeSession(1, false), makeSession(2)])).toEqual([1, 2]);
  });
});

describe("dropEndedFromGrid — what a tab change or leaving Tiles ends", () => {
  it("removes ended members and ids no longer known, keeps order", () => {
    const members = [makeSession(1), makeSession(2, false), makeSession(3)];
    expect(dropEndedFromGrid([3, 2, 1, 9], members)).toEqual([3, 1]);
  });
});

describe("resizeGrid", () => {
  it("a lowered limit keeps the first tiles in place and drops the last", () => {
    expect(resizeGrid([5, 1, 3, 2, 4, 6], sessions([1, 2, 3, 4, 5, 6]), 4)).toEqual([5, 1, 3, 2]);
  });

  it("a raised limit fills the new slots from live members off screen in attention order", () => {
    const members = [...sessions([1, 2, 3, 4, 5, 6, 7]), makeSession(8, false)];
    expect(resizeGrid([3, 1, 2, 4], members, 6)).toEqual([3, 1, 2, 4, 5, 6]);
  });

  it("a raised limit never fills from ended members and may stay short", () => {
    const members = [makeSession(1), makeSession(2, false)];
    expect(resizeGrid([1], members, 4)).toEqual([1]);
  });

  it("an equal limit changes nothing", () => {
    expect(resizeGrid([2, 1], sessions([1, 2, 3]), 2)).toEqual([2, 1]);
  });
});

describe("bringIn — bring a session on screen", () => {
  it("nothing moves when it already shows", () => {
    expect(bringIn([1, 2, 3, 4], 3, 4, 1)).toEqual([1, 2, 3, 4]);
  });

  it("a free slot takes it", () => {
    expect(bringIn([1, 2], 9, 4, 1)).toEqual([1, 2, 9]);
  });

  it("a full grid gives the active tile's slot", () => {
    expect(bringIn([1, 2, 3, 4], 9, 4, 3)).toEqual([1, 2, 9, 4]);
  });

  it.each([
    ["no active tile", null],
    ["an active tile not in the grid", 77],
  ])("takes the first slot with %s", (_name, active) => {
    expect(bringIn([1, 2, 3, 4], 9, 4, active)).toEqual([9, 2, 3, 4]);
  });

  it("does not mutate its input", () => {
    const grid = [1, 2];
    bringIn(grid, 9, 4, null);
    expect(grid).toEqual([1, 2]);
  });
});

describe("resolveActive", () => {
  it.each([
    ["held while it still shows", [1, 2, 3], 2, 2],
    ["the first when the held one left", [1, 2, 3], 9, 1],
    ["the first when none held", [4, 2], null, 4],
    ["null for an empty grid", [], null, null],
    ["null for an empty grid even with a held id", [], 5, null],
  ])("%s", (_name, grid, active, want) => {
    expect(resolveActive(grid, active)).toBe(want);
  });
});

describe("moveTile (plan move-tiles REQ-3/W6): pure insert-and-shift reorder — the only way the grid's order ever changes", () => {
  it("forward drag: dragging the first tile onto a later tile — plan edge case 2's worked example ([A,B,C,D] drop A on C -> [B,C,A,D])", () => {
    expect(moveTile([1, 2, 3, 4], 1, 3)).toEqual([2, 3, 1, 4]);
  });

  it("backward drag: dragging the last tile onto an earlier tile — plan edge case 2's worked example ([A,B,C,D] drop D on B -> [A,D,B,C])", () => {
    expect(moveTile([1, 2, 3, 4], 4, 2)).toEqual([1, 4, 2, 3]);
  });

  it("is identity (new array, same contents) when a tile is dropped on itself (edge case 1, W7)", () => {
    const input = [1, 2, 3, 4];
    const result = moveTile(input, 2, 2);
    expect(result).toEqual([1, 2, 3, 4]);
    expect(result).not.toBe(input);
  });

  it("is identity when the dragged id is no longer live — session removed mid-drag (edge case 6, W7)", () => {
    const input = [1, 2, 3, 4];
    const result = moveTile(input, 9, 2);
    expect(result).toEqual([1, 2, 3, 4]);
    expect(result).not.toBe(input);
  });

  it("is identity when the target id is no longer live — drop target removed mid-drag (W7)", () => {
    const input = [1, 2, 3, 4];
    const result = moveTile(input, 2, 9);
    expect(result).toEqual([1, 2, 3, 4]);
    expect(result).not.toBe(input);
  });

  it("preserves set membership and length for a middle-to-middle move", () => {
    const result = moveTile([1, 2, 3, 4, 5], 2, 4);
    expect(result).toHaveLength(5);
    expect([...result].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  it("dragging a tile one slot forward is a plain adjacent swap", () => {
    expect(moveTile([1, 2, 3, 4], 2, 3)).toEqual([1, 3, 2, 4]);
  });

  it("dragging a tile one slot backward is a plain adjacent swap", () => {
    expect(moveTile([1, 2, 3, 4], 3, 2)).toEqual([1, 3, 2, 4]);
  });
});

describe("visibleIds: the one 'ids visible in the current view' rule shared by features/surfaces.ts and features/reader.ts", () => {
  it("returns tilesLive verbatim outside Focus (view is Tiles)", () => {
    expect(visibleIds("tiles", null, [1, 2, 3])).toEqual([1, 2, 3]);
  });

  it("returns tilesLive verbatim outside Focus even when a focusedId is also set", () => {
    expect(visibleIds("tiles", 7, [1, 2, 3])).toEqual([1, 2, 3]);
  });

  it("returns just the focused id in Focus, ignoring tilesLive entirely", () => {
    expect(visibleIds("focus", 7, [1, 2, 3])).toEqual([7]);
  });

  it("returns an empty list in Focus when nothing is focused", () => {
    expect(visibleIds("focus", null, [1, 2, 3])).toEqual([]);
  });
});
