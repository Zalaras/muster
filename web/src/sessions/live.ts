import type { Density, View } from "../protocol/prefs";
import type { Session } from "../protocol/session";
import { insertAtDragTarget } from "./reorder";
import { sortSessions } from "./sort";

export function densityCount(density: Density): number {
  return density === "3x2" ? 6 : 4;
}

export function visibleIds(
  view: View,
  focusedId: number | null,
  onScreen: readonly number[],
): readonly number[] {
  if (view !== "focus") return onScreen;
  return focusedId !== null ? [focusedId] : [];
}

export function pruneGrid(grid: readonly number[], members: readonly Session[]): number[] {
  const known = new Set(members.map((s) => s.id));
  return grid.filter((id) => known.has(id));
}

export function dropEndedFromGrid(grid: readonly number[], members: readonly Session[]): number[] {
  return pruneGrid(
    grid,
    members.filter((s) => s.alive),
  );
}

export function resizeGrid(
  grid: readonly number[],
  members: readonly Session[],
  limit: number,
): number[] {
  if (grid.length >= limit) return grid.slice(0, limit);
  const shown = new Set(grid);
  const filler = sortSessions(members.filter((s) => s.alive && !shown.has(s.id)))
    .slice(0, limit - grid.length)
    .map((s) => s.id);
  return [...grid, ...filler];
}

export function bringIn(
  grid: readonly number[],
  id: number,
  limit: number,
  activeId: number | null,
): number[] {
  if (grid.includes(id)) return [...grid];
  if (grid.length < limit) return [...grid, id];
  const at = activeId === null ? -1 : grid.indexOf(activeId);
  const next = [...grid];
  next[at === -1 ? 0 : at] = id;
  return next;
}

export function fillGrid(members: readonly Session[], limit: number): number[] {
  return resizeGrid([], members, limit);
}

export function resolveActive(grid: readonly number[], active: number | null): number | null {
  if (active !== null && grid.includes(active)) return active;
  return grid[0] ?? null;
}

/**
 * Pure reorder: `sessions/reorder.ts`'s `insertAtDragTarget` (also `railorder.ts`'s
 * `moveCard`'s reorder), applied to plain ids. Identity (same contents, new array) when
 * the two ids are equal or either is not a member of `live` — a drop on self, a departed
 * drag source, or a departed drop target are all no-ops
 * (kb:adr/tiles-drag-reorder-header-handle-insert-shift).
 */
export function moveTile(live: readonly number[], draggedId: number, targetId: number): number[] {
  return insertAtDragTarget(live, (id) => id, draggedId, targetId) ?? [...live];
}
