import type { View } from "../protocol/prefs";
import type { Session } from "../protocol/session";

export function keepIdFor(state: { view: View; focusedId: number | null }): number | null {
  return state.view === "focus" ? state.focusedId : null;
}

export function isHiddenEnded(
  session: Session,
  hideEnded: boolean,
  keepId: number | null,
): boolean {
  return hideEnded && !session.alive && session.id !== keepId;
}

export function withoutHiddenEnded(
  sessions: readonly Session[],
  hideEnded: boolean,
  keepId: number | null,
): Session[] {
  return sessions.filter((s) => !isHiddenEnded(s, hideEnded, keepId));
}

export function hiddenEndedCount(
  sessions: readonly Session[],
  hideEnded: boolean,
  keepId: number | null,
): number {
  return sessions.filter((s) => isHiddenEnded(s, hideEnded, keepId)).length;
}

export function hiddenEndedText(n: number): string {
  return `${n} ended hidden`;
}
