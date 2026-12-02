import { describe, expect, it } from "vitest";
import { NOTIFICATION_PREF_DEFAULTS, parseNotificationPrefs } from "./notifyprefs";
import { parsePrefs } from "./prefs";
import { validSnapshot } from "./wirefixtures";

const D = NOTIFICATION_PREF_DEFAULTS;

describe("parseNotificationPrefs — absent keys take the defaults", () => {
  it("a missing notifications object is the defaults", () => {
    expect(parseNotificationPrefs(undefined)).toEqual(D);
  });

  it("an empty object is the defaults", () => {
    expect(parseNotificationPrefs({})).toEqual(D);
  });

  it("a partial events object keeps the other events at their defaults", () => {
    const parsed = parseNotificationPrefs({ events: { turnFinished: true, permission: false } });
    expect(parsed?.events).toEqual({ ...D.events, turnFinished: true, permission: false });
  });

  it("parses a fully explicit object unchanged", () => {
    const full = {
      enabled: false,
      channel: "inpage",
      sound: false,
      fiveHourAt: 50,
      sevenDayAt: 100,
      events: { ...D.events, limitReset: true },
    };
    expect(parseNotificationPrefs(full)).toEqual(full);
  });

  it("ignores unknown keys", () => {
    expect(parseNotificationPrefs({ future: 1, events: { future: 1 } })).toEqual(D);
  });
});

describe("parseNotificationPrefs — wrong shapes reject the whole object", () => {
  it.each([
    ["a non-object", "on"],
    ["null", null],
    ["non-boolean enabled", { enabled: "yes" }],
    ["channel outside the enum", { channel: "sms" }],
    ["non-boolean sound", { sound: 1 }],
    ["threshold outside the allowed set", { fiveHourAt: 60 }],
    ["string threshold", { sevenDayAt: "90" }],
    ["events not an object", { events: true }],
    ["a non-boolean event value", { events: { permission: "yes" } }],
  ])("rejects %s", (_name, value) => {
    expect(parseNotificationPrefs(value)).toBeNull();
  });

  it.each([50, 75, 80, 90, 95, 100])("accepts threshold %i", (n) => {
    expect(parseNotificationPrefs({ fiveHourAt: n })?.fiveHourAt).toBe(n);
  });

  it("a bad notifications object rejects the whole prefs", () => {
    expect(parsePrefs({ ...validSnapshot.prefs, notifications: { channel: "sms" } })).toBeNull();
  });

  it("prefs without a notifications key carry the defaults", () => {
    const { notifications, ...rest } = validSnapshot.prefs;
    expect(notifications).toEqual(D);
    expect(parsePrefs(rest)?.notifications).toEqual(D);
  });
});
