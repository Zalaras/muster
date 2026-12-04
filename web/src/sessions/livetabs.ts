import type { Group } from "../protocol/groups";
import type { Session } from "../protocol/session";
import {
  groupOf,
  groupsInRailOrder,
  summaryStateOf,
  UNGROUPED_NAME,
  type SummaryState,
} from "./sections";
import { sortSessions } from "./sort";

export const ALL_TAB = "all";
export const UNGROUPED_TAB = "ungrouped";

export interface TileTab {
  key: string;
  name: string;
  members: Session[];
  dots: SummaryState[];
}

export function tabKeyOf(session: Session, groups: readonly Group[]): string {
  const group = groupOf(session, groups);
  return group === null ? UNGROUPED_TAB : String(group.id);
}

export function tabHolds(key: string, session: Session, groups: readonly Group[]): boolean {
  return key === ALL_TAB || key === tabKeyOf(session, groups);
}

export function tabMembers(
  key: string,
  sessions: readonly Session[],
  groups: readonly Group[],
): Session[] {
  return sessions.filter((s) => tabHolds(key, s, groups));
}

function tabOf(key: string, name: string, members: Session[]): TileTab {
  return { key, name, members, dots: sortSessions(members).map(summaryStateOf) };
}

export function buildTabs(sessions: readonly Session[], groups: readonly Group[]): TileTab[] {
  const tabs = [tabOf(ALL_TAB, "All", [...sessions])];
  for (const group of groupsInRailOrder(groups)) {
    tabs.push(tabOf(String(group.id), group.name, tabMembers(String(group.id), sessions, groups)));
  }
  const loose = tabMembers(UNGROUPED_TAB, sessions, groups);
  if (loose.length > 0) tabs.push(tabOf(UNGROUPED_TAB, UNGROUPED_NAME, loose));
  return tabs;
}

export function tabForBringing(chosen: string, session: Session, groups: readonly Group[]): string {
  return tabHolds(chosen, session, groups) ? chosen : tabKeyOf(session, groups);
}

export function inboxSessions(sessions: readonly Session[], gridIds: readonly number[]): Session[] {
  const shown = new Set(gridIds);
  return sortSessions(
    sessions.filter(
      (s) => s.alive && !shown.has(s.id) && (s.state === "needs_input" || s.state === "failed"),
    ),
  );
}

export function inboxLabel(count: number): string {
  return count > 0 ? `● ${count} need you ▾` : "nothing waiting elsewhere";
}

export function resolveChosenTab(stored: string | null, tabs: readonly TileTab[]): string {
  return stored !== null && tabs.some((t) => t.key === stored) ? stored : ALL_TAB;
}

export function emptyTabText(name: string): string {
  return `No sessions in ${name} yet`;
}

export function emptyGridText(name: string): string {
  return `Nothing on screen in ${name} — click a chip below`;
}

export const EMPTY_TAB_HINT = " — drag a tile's header onto its tab, or use a tile's group control";

export function tabCountText(tab: TileTab): string {
  return String(tab.members.length);
}
