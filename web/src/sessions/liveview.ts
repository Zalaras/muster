import type { Group } from "../protocol/groups";
import type { Session } from "../protocol/session";
import { hiddenEndedCount, keepIdFor, withoutHiddenEnded } from "./hiddenended";
import { fillGrid, pruneGrid, resizeGrid, resolveActive } from "./live";
import { sortSessions } from "./sort";
import {
  buildTabs,
  EMPTY_TAB_HINT,
  emptyGridText,
  emptyTabText,
  inboxSessions,
  resolveChosenTab,
  tabMembers,
  type TileTab,
} from "./livetabs";

export interface TabGrid {
  ids: number[];
  limit: number;
}

export interface TilesInput {
  sessions: readonly Session[];
  groups: readonly Group[];
  hideEnded: boolean;
  limit: number;
  chosen: string;
  /** False until the first snapshot: the groups are not known yet, so a stored group tab is kept. */
  snapshotSeen: boolean;
  grids: ReadonlyMap<string, TabGrid>;
  active: number | null;
  maximised: number | null;
}

export interface EmptyNote {
  text: string;
  hint: string | null;
}

export interface TilesView {
  tabs: TileTab[];
  chosen: string;
  chosenReset: boolean;
  grid: TabGrid;
  displayed: number[];
  active: number | null;
  maximised: number | null;
  chips: Session[];
  hidden: number;
  hiddenElsewhere: number;
  store: TabGrid | null;
  emptyNote: EmptyNote | null;
  inbox: Session[];
  gridEmpty: boolean;
}

function settleGrid(input: TilesInput, key: string, visible: readonly Session[]): TabGrid {
  const holders = tabMembers(key, input.sessions, input.groups);
  const held = input.grids.get(key);
  if (!held) return { ids: fillGrid(visible, input.limit), limit: input.limit };
  const ids = pruneGrid(held.ids, holders);
  return {
    ids: held.limit === input.limit ? ids : resizeGrid(ids, visible, input.limit),
    limit: input.limit,
  };
}

function keepGrid(input: TilesInput, key: string, grid: TabGrid): TabGrid | null {
  return input.grids.has(key) || input.snapshotSeen ? grid : null;
}

function emptyNoteFor(
  input: TilesInput,
  tabs: readonly TileTab[],
  key: string,
  grid: TabGrid,
  hasChips: boolean,
): EmptyNote | null {
  if (input.sessions.length === 0 || grid.ids.length > 0) return null;
  const tab = tabs.find((t) => t.key === key);
  if (!tab) return null;
  return hasChips
    ? { text: emptyGridText(tab.name), hint: null }
    : { text: emptyTabText(tab.name), hint: EMPTY_TAB_HINT };
}

function maximisedTile(
  input: TilesInput,
  grid: readonly number[],
  byId: ReadonlyMap<number, Session>,
): number | null {
  const id = input.maximised;
  if (id === null || !grid.includes(id)) return null;
  return byId.get(id)?.alive ? id : null;
}

export function deriveTilesView(input: TilesInput): TilesView {
  const keepId = keepIdFor({ view: "tiles", focusedId: null });
  const shown = withoutHiddenEnded(input.sessions, input.hideEnded, keepId);
  const tabs = buildTabs(shown, input.groups);
  const key = resolveChosenTab(input.chosen, tabs);
  const visible = tabMembers(key, shown, input.groups);
  const grid = settleGrid(input, key, visible);
  const byId = new Map(input.sessions.map((s) => [s.id, s]));
  const maximised = maximisedTile(input, grid.ids, byId);
  const onGrid = new Set(grid.ids);
  const chips = sortSessions(visible.filter((s) => !onGrid.has(s.id)));
  const offGrid = tabMembers(key, input.sessions, input.groups).filter((s) => !onGrid.has(s.id));
  return {
    tabs,
    chosen: key,
    chosenReset: key !== input.chosen && input.snapshotSeen,
    grid,
    displayed: maximised === null ? grid.ids : [maximised],
    active: resolveActive(grid.ids, input.active),
    maximised,
    chips,
    hidden: hiddenEndedCount(offGrid, input.hideEnded, keepId),
    hiddenElsewhere: hiddenEndedCount(
      input.sessions.filter((s) => !onGrid.has(s.id)),
      input.hideEnded,
      keepId,
    ),
    store: keepGrid(input, key, grid),
    emptyNote: emptyNoteFor(input, tabs, key, grid, chips.length > 0),
    inbox: inboxSessions(input.sessions, grid.ids),
    gridEmpty: grid.ids.length === 0,
  };
}
