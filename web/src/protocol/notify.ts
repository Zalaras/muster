import { NOTIFY_PREF_EVENTS, type NotifyChannelChoice, isNotifyChannelChoice } from "./notifyprefs";
import { asNumber, isNullableString, isRecord, isString, parseNullable } from "./decode";

export const NOTIFY_EVENTS = [...NOTIFY_PREF_EVENTS, "test"] as const;
export type NotifyEvent = (typeof NOTIFY_EVENTS)[number];

export type NotifyChannel = Exclude<NotifyChannelChoice, "auto">;
export type UsageWindowName = "fiveHour" | "sevenDay";

export interface NotifyUsage {
  window: UsageWindowName;
  threshold: number | null;
  resetsAt: string;
}

export interface NotifyClaudeCode {
  from: string;
  to: string;
  status: "verified" | "below" | "above";
}

export interface NotifyMessage {
  type: "notify";
  id: string;
  event: NotifyEvent;
  channel: NotifyChannel;
  sound: boolean;
  sessionId: number | null;
  error: string | null;
  usage: NotifyUsage | null;
  claudeCode: NotifyClaudeCode | null;
}

export type PermissionReport = "granted" | "denied" | "default" | "unsupported";

export interface PresenceResponse {
  browser: string | null;
}

export type NotifyTestReason = "off" | "browser-not-allowed";

export interface NotifyTestResponse {
  channel: NotifyChannel | null;
  reason: NotifyTestReason | null;
}

function isNotifyEvent(value: unknown): value is NotifyEvent {
  return (NOTIFY_EVENTS as readonly unknown[]).includes(value);
}

function isNotifyChannel(value: unknown): value is NotifyChannel {
  return isNotifyChannelChoice(value) && value !== "auto";
}

function parseUsage(value: unknown): NotifyUsage | null {
  if (!isRecord(value)) return null;
  const window = value["window"];
  const resetsAt = value["resetsAt"];
  const threshold = parseNullable(value["threshold"], asNumber);
  if (window !== "fiveHour" && window !== "sevenDay") return null;
  if (!isString(resetsAt) || threshold === undefined) return null;
  return { window, threshold, resetsAt };
}

function parseClaudeCode(value: unknown): NotifyClaudeCode | null {
  if (!isRecord(value)) return null;
  const from = value["from"];
  const to = value["to"];
  const status = value["status"];
  if (!isString(from) || !isString(to)) return null;
  if (status !== "verified" && status !== "below" && status !== "above") return null;
  return { from, to, status };
}

export function parseNotifyMessage(rec: Record<string, unknown>): NotifyMessage | null {
  const id = rec["id"];
  const event = rec["event"];
  const channel = rec["channel"];
  const sound = rec["sound"];
  if (!isString(id) || !isNotifyEvent(event) || !isNotifyChannel(channel)) return null;
  if (typeof sound !== "boolean") return null;
  const sessionId = parseNullable(rec["sessionId"], asNumber);
  const usage = parseNullable(rec["usage"], parseUsage);
  const claudeCode = parseNullable(rec["claudeCode"], parseClaudeCode);
  const error = rec["error"] === undefined ? null : rec["error"];
  if (sessionId === undefined || usage === undefined || claudeCode === undefined) return null;
  if (!isNullableString(error)) return null;
  return { type: "notify", id, event, channel, sound, sessionId, error, usage, claudeCode };
}

export function parsePresenceResponse(value: unknown): PresenceResponse | null {
  if (!isRecord(value)) return null;
  const browser = value["browser"];
  if (!isNullableString(browser)) return null;
  return { browser };
}

export function parseNotifyTestResponse(value: unknown): NotifyTestResponse | null {
  if (!isRecord(value)) return null;
  const channel = value["channel"];
  const reason = value["reason"];
  if (channel !== null && !isNotifyChannel(channel)) return null;
  if (reason !== null && reason !== "off" && reason !== "browser-not-allowed") return null;
  return { channel, reason };
}
