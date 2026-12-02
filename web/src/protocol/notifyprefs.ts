import { isBoolean, isRecord, parseDefaulted } from "./decode";

export const NOTIFY_CHANNELS = ["auto", "browser", "inpage"] as const;
export type NotifyChannelChoice = (typeof NOTIFY_CHANNELS)[number];

export const USAGE_THRESHOLDS = [50, 75, 80, 90, 95, 100] as const;
export type UsageThreshold = (typeof USAGE_THRESHOLDS)[number];

export const NOTIFY_PREF_EVENTS = [
  "permission",
  "turnFinished",
  "turnFailed",
  "sessionEnded",
  "fiveHour",
  "sevenDay",
  "limitReset",
  "claudeUpdated",
] as const;
export type NotifyPrefEvent = (typeof NOTIFY_PREF_EVENTS)[number];

export interface NotificationPrefs {
  enabled: boolean;
  channel: NotifyChannelChoice;
  sound: boolean;
  fiveHourAt: UsageThreshold;
  sevenDayAt: UsageThreshold;
  events: Record<NotifyPrefEvent, boolean>;
}

export type NotificationPrefsPatch = Partial<Omit<NotificationPrefs, "events">> & {
  events?: Partial<Record<NotifyPrefEvent, boolean>>;
};

export const NOTIFICATION_PREF_DEFAULTS: NotificationPrefs = {
  enabled: true,
  channel: "auto",
  sound: true,
  fiveHourAt: 80,
  sevenDayAt: 90,
  events: {
    permission: true,
    turnFinished: false,
    turnFailed: true,
    sessionEnded: true,
    fiveHour: true,
    sevenDay: true,
    limitReset: false,
    claudeUpdated: true,
  },
};

export function isNotifyChannelChoice(value: unknown): value is NotifyChannelChoice {
  return (NOTIFY_CHANNELS as readonly unknown[]).includes(value);
}

export function isUsageThreshold(value: unknown): value is UsageThreshold {
  return (USAGE_THRESHOLDS as readonly unknown[]).includes(value);
}

function parseEvents(raw: unknown): Record<NotifyPrefEvent, boolean> | null {
  if (raw === undefined) return NOTIFICATION_PREF_DEFAULTS.events;
  if (!isRecord(raw)) return null;
  const events = { ...NOTIFICATION_PREF_DEFAULTS.events };
  for (const key of NOTIFY_PREF_EVENTS) {
    const value = raw[key];
    if (value === undefined) continue;
    if (!isBoolean(value)) return null;
    events[key] = value;
  }
  return events;
}

export function parseNotificationPrefs(raw: unknown): NotificationPrefs | null {
  if (raw === undefined) return NOTIFICATION_PREF_DEFAULTS;
  if (!isRecord(raw)) return null;
  const d = NOTIFICATION_PREF_DEFAULTS;
  const enabled = parseDefaulted(raw["enabled"], d.enabled, isBoolean);
  const channel = parseDefaulted(raw["channel"], d.channel, isNotifyChannelChoice);
  const sound = parseDefaulted(raw["sound"], d.sound, isBoolean);
  const fiveHourAt = parseDefaulted(raw["fiveHourAt"], d.fiveHourAt, isUsageThreshold);
  const sevenDayAt = parseDefaulted(raw["sevenDayAt"], d.sevenDayAt, isUsageThreshold);
  const events = parseEvents(raw["events"]);
  if (enabled === null || channel === null || sound === null) return null;
  if (fiveHourAt === null || sevenDayAt === null || events === null) return null;
  return { enabled, channel, sound, fiveHourAt, sevenDayAt, events };
}
