import { describe, expect, it } from "vitest";
import { makeGroup } from "../protocol/testfixtures";
import type { Session } from "../protocol/session";
import { deriveTilesView, type TabGrid, type TilesInput } from "./liveview";
import { ALL_TAB, UNGROUPED_TAB } from "./livetabs";
import { makeSession as sharedSession } from "./testfixtures";

// Strictly increasing stateSince makes attention order ascending id among idle sessions.
function s(id: number, overrides: Partial<Session> = {}): Session {
  const at = `2026-08-22T00:00:${String(id).padStart(2, "0")}Z`;
  return sharedSession({ id, stateSince: at, createdAt: at, ...overrides });
}

function input(overrides: Partial<TilesInput> = {}): TilesInput {
  return {
    sessions: [],
    groups: [],
    hideEnded: false,
    limit: 4,
    chosen: ALL_TAB,
    snapshotSeen: true,
    grids: new Map(),
    active: null,
    maximised: null,
    ...overrides,
  };
}

function gridOf(...ids: number[]): ReadonlyMap<string, TabGrid> {
  return new Map([[ALL_TAB, { ids, limit: 4 }]]);
}

const many = [1, 2, 3, 4, 5, 6].map((id) => s(id));

describe("deriveTilesView — a tab's grid", () => {
  it("fills an unvisited tab in attention order up to the limit; the rest are chips", () => {
    const v = deriveTilesView(input({ sessions: many }));
    expect(v.grid).toEqual({ ids: [1, 2, 3, 4], limit: 4 });
    expect(v.displayed).toEqual([1, 2, 3, 4]);
    expect(v.chips.map((c) => c.id)).toEqual([5, 6]);
    expect(v.gridEmpty).toBe(false);
  });

  it("a six-slot limit fills six", () => {
    expect(deriveTilesView(input({ sessions: many, limit: 6 })).grid.ids).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
  });

  it("keeps a held grid as it is, never re-sorting it for a state change", () => {
    const sessions = [s(1), s(2), s(3, { state: "needs_input" }), s(4), s(5)];
    const v = deriveTilesView(input({ sessions, grids: gridOf(4, 2, 1) }));
    expect(v.grid.ids).toEqual([4, 2, 1]);
  });

  it("a session newly arrived in a visited tab is a chip, not a tile (free slot or not)", () => {
    const v = deriveTilesView(input({ sessions: [s(1), s(2), s(9)], grids: gridOf(2, 1) }));
    expect(v.grid.ids).toEqual([2, 1]);
    expect(v.chips.map((c) => c.id)).toEqual([9]);
  });

  it("prunes a session that left the tab but keeps an ended tile that is still in it", () => {
    const sessions = [s(1, { alive: false }), s(2)];
    const v = deriveTilesView(input({ sessions, grids: gridOf(3, 1, 2) }));
    expect(v.grid.ids).toEqual([1, 2]);
  });

  it("an emptied held grid stays empty, its members left as chips", () => {
    const v = deriveTilesView(input({ sessions: many, grids: gridOf(99) }));
    expect(v.grid.ids).toEqual([]);
    expect(v.gridEmpty).toBe(true);
    expect(v.chips.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("a never-visited tab still fills when another tab's grid is held", () => {
    const groups = [makeGroup({ id: 7 })];
    const sessions = [s(1, { groupId: 7 }), s(2, { groupId: 7 }), s(3)];
    const v = deriveTilesView(input({ sessions, groups, chosen: "7", grids: gridOf(99) }));
    expect(v.grid.ids).toEqual([1, 2]);
  });

  it("a lowered limit moves the last tiles to chips, a raised one fills from live off-screen", () => {
    const lowered = deriveTilesView(input({ sessions: many, limit: 2, grids: gridOf(1, 2, 3, 4) }));
    expect(lowered.grid).toEqual({ ids: [1, 2], limit: 2 });
    expect(lowered.chips.map((c) => c.id)).toEqual([3, 4, 5, 6]);

    const raised = deriveTilesView(input({ sessions: many, limit: 6, grids: gridOf(1, 2, 3, 4) }));
    expect(raised.grid.ids).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("no sessions: an empty tab with no tile and no chip", () => {
    const v = deriveTilesView(input());
    expect(v.gridEmpty).toBe(true);
    expect(v.displayed).toEqual([]);
    expect(v.active).toBeNull();
  });
});

describe("deriveTilesView — tabs and the chosen one", () => {
  const groups = [makeGroup({ id: 7, name: "Infra" })];
  const sessions = [s(1, { groupId: 7 }), s(2, { groupId: 7 }), s(3), s(4)];

  it("shows the chosen group tab's own members", () => {
    const v = deriveTilesView(input({ sessions, groups, chosen: "7" }));
    expect(v.chosen).toBe("7");
    expect(v.grid.ids).toEqual([1, 2]);
    expect(v.tabs.map((t) => t.key)).toEqual([ALL_TAB, "7", UNGROUPED_TAB]);
  });

  it("a stored tab that no longer exists resets to All once a snapshot was seen", () => {
    const v = deriveTilesView(input({ sessions, groups, chosen: "42" }));
    expect(v.chosen).toBe(ALL_TAB);
    expect(v.chosenReset).toBe(true);
  });

  it("before the first snapshot the stored choice is kept (groups are not known yet)", () => {
    const v = deriveTilesView(
      input({ sessions: [], groups: [], chosen: "7", snapshotSeen: false }),
    );
    expect(v.chosen).toBe(ALL_TAB);
    expect(v.chosenReset).toBe(false);
  });

  it("an empty group tab is gridEmpty, with no chips", () => {
    const v = deriveTilesView(input({ sessions: [s(3)], groups, chosen: "7" }));
    expect(v.gridEmpty).toBe(true);
  });
});

describe("deriveTilesView — active and maximised tile", () => {
  const sessions = [s(1), s(2), s(3, { alive: false })];

  it.each([
    ["the held active tile while it shows", 2, 2],
    ["the first tile when the held one left", 9, 1],
    ["the first tile when none held", null, 1],
  ])("active: %s", (_n, held, want) => {
    expect(deriveTilesView(input({ sessions, active: held })).active).toBe(want);
  });

  it("a maximised live tile is the one displayed", () => {
    const v = deriveTilesView(input({ sessions, grids: gridOf(1, 2), maximised: 2 }));
    expect(v.maximised).toBe(2);
    expect(v.displayed).toEqual([2]);
  });

  it.each([
    ["not in the grid", 9],
    ["ended", 3],
  ])("a maximised tile that is %s is dropped", (_n, id) => {
    const v = deriveTilesView(input({ sessions, grids: gridOf(1, 2, 3), maximised: id }));
    expect(v.maximised).toBeNull();
    expect(v.displayed).toEqual([1, 2, 3]);
  });
});

describe("deriveTilesView — hide ended", () => {
  const sessions = [s(1), s(2, { alive: false }), s(3, { alive: false }), s(4)];

  it("without the pref an ended session is a chip after the live ones", () => {
    const v = deriveTilesView(input({ sessions, limit: 1, grids: gridOf(1) }));
    expect(v.chips.map((c) => c.id)).toEqual([4, 2, 3]);
    expect(v.hidden).toBe(0);
  });

  it("with the pref hidden ended sessions leave the chips and are counted", () => {
    const v = deriveTilesView(input({ sessions, hideEnded: true, limit: 1, grids: gridOf(1) }));
    expect(v.chips.map((c) => c.id)).toEqual([4]);
    expect(v.hidden).toBe(2);
  });

  it("an ended tile already in the grid stays and is not counted as hidden", () => {
    const v = deriveTilesView(input({ sessions, hideEnded: true, grids: gridOf(1, 2) }));
    expect(v.grid.ids).toEqual([1, 2]);
    expect(v.hidden).toBe(1);
  });

  it("hidden ended sessions never fill a grid or make a tab", () => {
    const only = [s(1, { alive: false, groupId: 7 })];
    const v = deriveTilesView(
      input({ sessions: only, groups: [makeGroup({ id: 7 })], hideEnded: true }),
    );
    expect(v.grid.ids).toEqual([]);
    expect(v.gridEmpty).toBe(true);
    expect(v.tabs.find((t) => t.key === "7")?.members).toEqual([]);
  });
});

describe("deriveTilesView — inbox", () => {
  it("holds waiting sessions that are off screen, across tabs", () => {
    const sessions = [s(1), s(2), s(3, { state: "needs_input" }), s(4, { state: "failed" })];
    const v = deriveTilesView(input({ sessions, limit: 2, grids: gridOf(1, 2) }));
    expect(v.inbox.map((x) => x.id)).toEqual([3, 4]);
  });

  it("a waiting session on screen is not in the inbox", () => {
    const sessions = [s(1, { state: "needs_input" }), s(2)];
    expect(deriveTilesView(input({ sessions })).inbox).toEqual([]);
  });
});

describe("deriveTilesView — store, hiddenElsewhere and emptyNote", () => {
  const groups = [makeGroup({ id: 7, name: "Infra" })];
  const held = (ids: number[]) => new Map([["7", { ids, limit: 4 }]]);

  it("store keeps a held grid whose tab emptied to no ids and no chips, and a newcomer is a chip", () => {
    const emptied = deriveTilesView(
      input({ sessions: [s(1)], groups, chosen: "7", grids: held([99]) }),
    );
    expect(emptied.chips).toEqual([]);
    expect(emptied.store).toEqual({ ids: [], limit: 4 });

    const arrived = deriveTilesView(
      input({
        sessions: [s(1), s(5, { groupId: 7 })],
        groups,
        chosen: "7",
        grids: new Map([["7", emptied.store as TabGrid]]),
      }),
    );
    expect(arrived.grid.ids).toEqual([]);
    expect(arrived.chips.map((c) => c.id)).toEqual([5]);
  });

  it("a never-populated tab visited after the snapshot records an empty grid, so a later arrival is a chip", () => {
    const visit = deriveTilesView(input({ sessions: [s(1)], groups, chosen: "7" }));
    expect(visit.store).toEqual({ ids: [], limit: 4 });
    const arrived = deriveTilesView(
      input({
        sessions: [s(1), s(5, { groupId: 7 })],
        groups,
        chosen: "7",
        grids: new Map([["7", visit.store as TabGrid]]),
      }),
    );
    expect(arrived.grid.ids).toEqual([]);
    expect(arrived.chips.map((c) => c.id)).toEqual([5]);
  });

  it("a tab never shown still fills on its first visit when it has members", () => {
    const first = deriveTilesView(
      input({ sessions: [s(1), s(5, { groupId: 7 })], groups, chosen: "7" }),
    );
    expect(first.grid.ids).toEqual([5]);
    expect(first.store).toEqual({ ids: [5], limit: 4 });
  });

  it("store is null before any session exists, even pre-snapshot", () => {
    expect(deriveTilesView(input({ snapshotSeen: false })).store).toBeNull();
  });

  it("store is the grid for a first visit that fills, and a raised limit resizes a held grid", () => {
    expect(deriveTilesView(input({ sessions: many })).store).toEqual({
      ids: [1, 2, 3, 4],
      limit: 4,
    });
    const raised = deriveTilesView(input({ sessions: many, limit: 6, grids: gridOf(1, 2, 3, 4) }));
    expect(raised.store).toEqual({ ids: [1, 2, 3, 4, 5, 6], limit: 6 });
  });

  it("hiddenElsewhere counts every off-screen hidden ended session; hidden only the chosen tab's", () => {
    const sessions = [
      s(1, { groupId: 7 }),
      s(2, { groupId: 7, alive: false }),
      s(3, { alive: false }),
      s(4, { groupId: 7, alive: false }),
    ];
    const v = deriveTilesView(
      input({ sessions, groups, chosen: "7", hideEnded: true, grids: held([1, 4]) }),
    );
    expect(v.grid.ids).toEqual([1, 4]);
    expect(v.hidden).toBe(1);
    expect(v.hiddenElsewhere).toBe(2);
  });

  it("emptyNote with chips names the tab and has no hint", () => {
    const v = deriveTilesView(
      input({ sessions: [s(1, { groupId: 7 })], groups, chosen: "7", grids: held([99]) }),
    );
    expect(v.emptyNote).toEqual({
      text: "Nothing on screen in Infra — click a chip below",
      hint: null,
    });
  });

  it("emptyNote with no chips says no sessions yet and carries the hint", () => {
    const v = deriveTilesView(input({ sessions: [s(1)], groups, chosen: "7" }));
    expect(v.emptyNote?.text).toBe("No sessions in Infra yet");
    expect(v.emptyNote?.hint).toMatch(/drag a tile's header/);
  });

  it("emptyNote is null when the grid has tiles or there are no sessions", () => {
    expect(deriveTilesView(input({ sessions: many })).emptyNote).toBeNull();
    expect(deriveTilesView(input()).emptyNote).toBeNull();
  });
});
