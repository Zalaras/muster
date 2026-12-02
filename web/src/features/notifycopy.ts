import type { NotifyMessage, NotifyTestResponse, PermissionReport } from "../protocol/notify";
import type { PermissionView } from "../render/notifysettings";
import { formatResetsBare } from "../sessions/format";

export interface NoticeCopy {
  title: string;
  body: string;
}

const SESSION_TITLES = {
  permission: "Waiting for permission",
  turnFinished: "Turn finished",
  turnFailed: "Turn failed",
  sessionEnded: "Session ended",
} as const;

const MISSING_SESSION_NAME = "a session";

function usageCopy(msg: NotifyMessage, now: Date): NoticeCopy | null {
  const usage = msg.usage;
  if (!usage) return null;
  if (msg.event === "limitReset") {
    const title = usage.window === "fiveHour" ? "5-hour limit reset" : "Weekly limit reset";
    return { title, body: "Sessions can run again" };
  }
  const label = usage.window === "fiveHour" ? "5-hour" : "Weekly";
  return {
    title: `${label} usage at ${usage.threshold}%`,
    body: `Resets at ${formatResetsBare(usage.resetsAt, now)}`,
  };
}

function claudeCodeCopy(msg: NotifyMessage): NoticeCopy | null {
  const update = msg.claudeCode;
  if (!update) return null;
  const range = `${update.from} → ${update.to}`;
  const verdict = update.status === "verified" ? "verified" : "not verified by Muster yet";
  return { title: "Claude Code updated", body: `${range} · ${verdict}` };
}

export function composeNotice(
  msg: NotifyMessage,
  sessionName: string | null,
  now: Date,
): NoticeCopy | null {
  const name = sessionName ?? MISSING_SESSION_NAME;
  switch (msg.event) {
    case "permission":
    case "turnFinished":
    case "sessionEnded":
      return { title: SESSION_TITLES[msg.event], body: name };
    case "turnFailed":
      return { title: SESSION_TITLES.turnFailed, body: `${name} · ${msg.error ?? "error"}` };
    case "fiveHour":
    case "sevenDay":
    case "limitReset":
      return usageCopy(msg, now);
    case "claudeUpdated":
      return claudeCodeCopy(msg);
    case "test":
      return { title: "Test notification", body: "Muster notifications are working" };
  }
}

export function stripeToken(event: NotifyMessage["event"]): string {
  switch (event) {
    case "permission":
      return "amber";
    case "turnFailed":
      return "rose";
    case "turnFinished":
    case "sessionEnded":
      return "idle";
    default:
      return "fg-muted";
  }
}

const ALLOWED_NOTE = "The browser itself may still be off in macOS settings.";
const BLOCKED_NOTE = "Unblock notifications from the icon left of the address bar.";
const UNSUPPORTED_NOTE = "This browser does not support notifications.";

export function permissionView(
  permission: PermissionReport,
  browserName: string | null,
): PermissionView {
  const browser = browserName ?? "Browser";
  switch (permission) {
    case "granted":
      return { browser, state: "Allowed", showAllow: false, note: ALLOWED_NOTE };
    case "default":
      return { browser, state: "Not asked yet", showAllow: true, note: "" };
    case "denied":
      return { browser, state: "Blocked", showAllow: false, note: BLOCKED_NOTE };
    case "unsupported":
      return { browser, state: "Blocked", showAllow: false, note: UNSUPPORTED_NOTE };
  }
}

export function testResultText(result: NotifyTestResponse | null): string {
  if (!result) return "";
  if (result.channel === "browser") return "Sent through the browser";
  if (result.channel === "inpage") return "Shown in page";
  if (result.reason === "off") return "Not sent — notifications are off";
  return "Not sent — the browser has not allowed notifications";
}
