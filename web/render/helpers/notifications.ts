// Locators for the Settings dialog's tab row and Notifications panel and for the in-page
// notification stack, written against the plan's Testable UI Elements table (notifications).
// Pure DOM, so a render spec uses them directly against a fixture's prefs.
import type { Locator, Page } from "./harness";

export type NotifyEventLabel =
  | "Waiting for permission"
  | "Turn finished"
  | "Turn failed"
  | "Session ended"
  | "5-hour usage passes"
  | "Weekly usage passes"
  | "Usage limit resets"
  | "Claude Code is updated";

export const NOTIFY_EVENT_LABELS: NotifyEventLabel[] = [
  "Waiting for permission",
  "Turn finished",
  "Turn failed",
  "Session ended",
  "5-hour usage passes",
  "Weekly usage passes",
  "Usage limit resets",
  "Claude Code is updated",
];

export function settingsTabList(dialog: Locator): Locator {
  return dialog.getByRole("tablist", { name: "Settings sections" });
}

/** A section's tab, inside the `Settings sections` tablist. */
export function settingsTab(dialog: Locator, name: "General" | "Notifications"): Locator {
  return settingsTabList(dialog).getByRole("tab", { name, exact: true });
}

/** The tab's own panel (`role="tabpanel"` named by its tab). General's is the form. */
export function settingsPanel(dialog: Locator, name: "General" | "Notifications"): Locator {
  return dialog.getByRole("tabpanel", { name, exact: true });
}

export function notifySwitch(dialog: Locator, name: string): Locator {
  return dialog.getByRole("switch", { name, exact: true });
}

export function notifyChannelRadio(dialog: Locator, name: "Auto" | "Browser" | "In page") {
  return dialog.getByRole("radio", { name, exact: true });
}

export function notifyThreshold(dialog: Locator, which: "5-hour" | "Weekly"): Locator {
  return dialog.getByRole("combobox", { name: `${which} threshold`, exact: true });
}

export function notifyAllowButton(dialog: Locator): Locator {
  return dialog.getByRole("button", { name: "Allow", exact: true });
}

export function notifyTestButton(dialog: Locator): Locator {
  return dialog.getByRole("button", { name: "Send test notification", exact: true });
}

export function notifyPermissionState(dialog: Locator): Locator {
  return dialog.getByText(/^(Allowed|Not asked yet|Blocked)$/);
}

/** `<section aria-label="Notifications">` — the in-page stack. */
export function notifyStack(page: Page): Locator {
  return page.getByRole("region", { name: "Notifications", exact: true });
}

export function notifyCardBody(page: Page, title: string | RegExp): Locator {
  return notifyStack(page).getByRole("button", { name: title });
}

export function notifyDismiss(page: Page): Locator {
  return notifyStack(page).getByRole("button", { name: "Dismiss notification" });
}

type NotifyEvent =
  | "permission"
  | "turnFinished"
  | "turnFailed"
  | "sessionEnded"
  | "fiveHour"
  | "sevenDay"
  | "limitReset"
  | "claudeUpdated"
  | "test";

/** An in-page `notify` wire frame (kb:anchor/ws.notify) — what the daemon sends one socket. */
export function notifyFrame(
  event: NotifyEvent,
  sessionId: number | null,
  extra: { error?: string; usage?: object } = {},
): object {
  return {
    type: "notify",
    id: `n-${event}`,
    event,
    channel: "inpage",
    sound: false,
    sessionId,
    error: extra.error ?? null,
    usage: extra.usage ?? null,
    claudeCode: null,
  };
}
