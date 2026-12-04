import { describe, expect, it } from "vitest";
import { makeGroup } from "../protocol/testfixtures";
import {
  ALL_TAB,
  buildTabs,
  emptyTabText,
  inboxLabel,
  inboxSessions,
  resolveChosenTab,
  tabCountText,
  tabForBringing,
  tabHolds,
  tabKeyOf,
  tabMembers,
  UNGROUPED_TAB,
} from "./livetabs";
import { makeSession } from "./testfixtures";

const infra = makeGroup({ id: 7, name: "Infra", pos: 2 });
const web = makeGroup({ id: 3, name: "Web", pos: 1 });
const groups = [infra, web];

const a = makeSession({ id: 1, groupId: 7 });
const b = makeSession({ id: 2, groupId: 3 });
const c = makeSession({ id: 3, groupId: null });
const stray = makeSession({ id: 4, groupId: 99 }); // names no known group
const all = [a, b, c, stray];

describe("tabKeyOf / tabHolds", () => {
  it.each([
    ["a grouped session", a, "7"],
    ["a loose session", c, UNGROUPED_TAB],
    ["an unknown group id reads as none", stray, UNGROUPED_TAB],
  ])("%s", (_n, session, key) => {
    expect(tabKeyOf(session, groups)).toBe(key);
  });

  it("All holds everyone, a group tab only its members", () => {
    expect(all.every((s) => tabHolds(ALL_TAB, s, groups))).toBe(true);
    expect(tabHolds("7", a, groups)).toBe(true);
    expect(tabHolds("7", b, groups)).toBe(false);
  });

  it("tabMembers filters in input order", () => {
    expect(tabMembers(UNGROUPED_TAB, all, groups).map((s) => s.id)).toEqual([3, 4]);
    expect(tabMembers(ALL_TAB, all, groups).map((s) => s.id)).toEqual([1, 2, 3, 4]);
  });
});

describe("buildTabs", () => {
  it("lists All, each group in rail order, then Ungrouped while any session is loose", () => {
    const tabs = buildTabs(all, groups);
    expect(tabs.map((t) => [t.key, t.name, t.members.length])).toEqual([
      [ALL_TAB, "All", 4],
      ["3", "Web", 1],
      ["7", "Infra", 1],
      [UNGROUPED_TAB, "Ungrouped", 2],
    ]);
  });

  it("omits Ungrouped when every session is grouped", () => {
    expect(buildTabs([a, b], groups).map((t) => t.key)).toEqual([ALL_TAB, "3", "7"]);
  });

  it("keeps an empty group's tab, with no dots", () => {
    const tabs = buildTabs([a], groups);
    const web = tabs.find((t) => t.key === "3");
    expect(web?.members).toEqual([]);
    expect(web?.dots).toEqual([]);
  });

  it("with no sessions at all there is only All", () => {
    expect(buildTabs([], groups).map((t) => t.key)).toEqual([ALL_TAB, "3", "7"]);
    expect(buildTabs([], []).map((t) => t.key)).toEqual([ALL_TAB]);
  });

  it("dots are one state per member in attention order, ended last", () => {
    const working = makeSession({ id: 10, state: "working" });
    const waiting = makeSession({ id: 11, state: "needs_input" });
    const gone = makeSession({ id: 12, alive: false });
    const [allTab] = buildTabs([gone, working, waiting], []);
    expect(allTab?.dots).toEqual(["needs_input", "working", "ended"]);
  });
});

describe("tabForBringing — the tab a brought-on-screen session lands in", () => {
  it.each([
    ["the chosen tab holds it", ALL_TAB, a, ALL_TAB],
    ["the chosen group is its own", "7", a, "7"],
    ["the chosen tab is another group's", "3", a, "7"],
    ["a loose session leaves a group tab for Ungrouped", "7", c, UNGROUPED_TAB],
  ])("%s", (_n, chosen, session, want) => {
    expect(tabForBringing(chosen, session, groups)).toBe(want);
  });
});

describe("inboxSessions / inboxLabel", () => {
  const waiting = makeSession({ id: 20, state: "needs_input" });
  const failed = makeSession({ id: 21, state: "failed" });
  const idleUnread = makeSession({ id: 22, state: "idle", unread: true });
  const working = makeSession({ id: 23, state: "working" });
  const endedWaiting = makeSession({ id: 24, state: "needs_input", alive: false });
  const sessions = [working, idleUnread, failed, waiting, endedWaiting];

  it("holds live needs-input and failed sessions not in the grid, in attention order", () => {
    expect(inboxSessions(sessions, []).map((s) => s.id)).toEqual([20, 21]);
  });

  it("leaves out a session already in the grid", () => {
    expect(inboxSessions(sessions, [20]).map((s) => s.id)).toEqual([21]);
  });

  it("is empty when nothing waits", () => {
    expect(inboxSessions([working, idleUnread], [])).toEqual([]);
  });

  it.each([
    [0, "nothing waiting elsewhere"],
    [1, "● 1 need you ▾"],
    [4, "● 4 need you ▾"],
  ])("label for %i", (n, want) => {
    expect(inboxLabel(n)).toBe(want);
  });
});

describe("resolveChosenTab", () => {
  const tabs = buildTabs(all, groups);

  it.each([
    ["a stored tab that exists", "7", "7"],
    ["a stored tab that is gone falls back to All", "42", ALL_TAB],
    ["nothing stored is All", null, ALL_TAB],
  ])("%s", (_n, stored, want) => {
    expect(resolveChosenTab(stored, tabs)).toBe(want);
  });
});

describe("tab text", () => {
  it("names the empty tab", () => {
    expect(emptyTabText("Infra")).toBe("No sessions in Infra yet");
  });

  it("a tab's count is its member count, ended included", () => {
    const [allTab] = buildTabs([a, makeSession({ id: 9, alive: false })], groups);
    expect(allTab && tabCountText(allTab)).toBe("2");
  });
});
