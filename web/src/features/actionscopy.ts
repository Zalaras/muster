// Stop/Remove confirm dialogs' body-text composition — split
// out of render/confirm.ts: a DOM-free decision with one controller
// caller, features/actions.ts, lives beside it, not in `render/`. `render/confirm.ts`
// stays the DOM half: `initConfirmDialogs`'s `openEnd`/`openRemove` take the text these
// produce as a parameter and only ever assign it to `textContent`.
import type { BatchResult } from "../protocol/batch";
import type { Session } from "../protocol/session";
import { displayTitle, repoLine } from "../sessions/card";
import { sessionsPhrase } from "../sessions/sections";

/** The single-session dialogs' title and confirm label — the markup's own text, passed in like
 * the batch copy (the batch copy below) because one dialog serves both. */
export const END_DIALOG_TITLE = "Stop session?";
export const END_CONFIRM_LABEL = "Stop session";
export const REMOVE_DIALOG_TITLE = "Remove session?";
export const REMOVE_CONFIRM_LABEL = "Remove";

function sessionLabel(session: Session): string {
  return `${displayTitle(session)} — ${repoLine(session)}`;
}

/** Stop dialog copy: names the session, says it stays as ended and can be
 * resumed. */
export function endDialogBody(session: Session): string {
  return (
    `${sessionLabel(session)}. Kills the tmux pane and the claude inside it. The card stays in the rail ` +
    "as ended — Resume can pick the conversation back up if this was a slip."
  );
}

/** Remove dialog copy (kb:adr/actions-remove-allowed-on-live-session): it disappears and
 * cannot be resumed from here, plus — only when the target is still alive — "ends the
 * session first", the exact phrase web/e2e/actions.spec.ts asserts. */
export function removeDialogBody(session: Session): string {
  const endsFirst = session.alive ? " This ends the session first." : "";
  return (
    `${sessionLabel(session)}.${endsFirst} Deletes it from Muster for good — the card disappears and it ` +
    "can no longer be resumed from here."
  );
}

export function batchReport(result: BatchResult): string | null {
  if (result.skipped.length === 0 && result.failed.length === 0) return null;
  return "Not every session was handled — some were skipped or failed.";
}

export function stopManyTitle(n: number): string {
  return `Stop ${sessionsPhrase(n)}?`;
}

export function stopManyBody(fromGroup: boolean): string {
  const base =
    "Each is stopped the way Stop does: it stays in the rail as ended and can be resumed.";
  return fromGroup ? `${base} The group stays.` : base;
}

export function stopManyConfirm(n: number): string {
  return `Stop ${n}`;
}

export function removeManyTitle(n: number): string {
  return `Remove ${sessionsPhrase(n)}?`;
}

export function removeManyBody(live: number): string {
  const stopFirst = live > 0 ? `${live} of them are alive and will be stopped first. ` : "";
  return `${stopFirst}A removed session cannot be resumed.`;
}

export function removeManyConfirm(n: number): string {
  return `Remove ${n}`;
}
