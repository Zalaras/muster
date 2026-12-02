import { describe, expect, it } from "vitest";
import { parseMessage } from "./messages";
import { NOTIFY_EVENTS, parseNotifyTestResponse, parsePresenceResponse } from "./notify";
import { NOTIFY_PREF_EVENTS } from "./notifyprefs";

const base = {
  type: "notify",
  id: "n-1",
  event: "permission",
  channel: "browser",
  sound: true,
  sessionId: 7,
  error: null,
  usage: null,
  claudeCode: null,
};

describe("parseMessage — notify", () => {
  it("parses a session event", () => {
    expect(parseMessage(base)).toEqual(base);
  });

  it("an absent error and null sessionId decode to null", () => {
    const { error, ...rest } = base;
    expect(parseMessage({ ...rest, sessionId: null })).toEqual({ ...base, sessionId: null });
  });

  it("carries a turnFailed error string", () => {
    const msg = { ...base, event: "turnFailed", error: "rate_limit" };
    expect(parseMessage(msg)).toEqual(msg);
  });

  it("parses a usage event", () => {
    const msg = {
      ...base,
      event: "fiveHour",
      sessionId: null,
      usage: { window: "fiveHour", threshold: 80, resetsAt: "2026-12-01T10:00:00Z" },
    };
    expect(parseMessage(msg)).toEqual(msg);
  });

  it("a limitReset usage carries a null threshold", () => {
    const msg = {
      ...base,
      event: "limitReset",
      usage: { window: "sevenDay", threshold: null, resetsAt: "2026-12-01T10:00:00Z" },
    };
    expect(parseMessage(msg)).toEqual(msg);
  });

  it("parses a claudeUpdated event", () => {
    const msg = {
      ...base,
      event: "claudeUpdated",
      claudeCode: { from: "2.1.1", to: "2.1.2", status: "below" },
    };
    expect(parseMessage(msg)).toEqual(msg);
  });

  it.each([
    ["an unknown event", { event: "nope" }],
    ["an unknown channel", { channel: "email" }],
    ["a missing id", { id: undefined }],
    ["a non-boolean sound", { sound: "yes" }],
    ["a string sessionId", { sessionId: "7" }],
    ["a numeric error", { error: 5 }],
    ["a usage with an unknown window", { usage: { window: "daily", threshold: 1, resetsAt: "x" } }],
    ["a usage missing resetsAt", { usage: { window: "fiveHour", threshold: 1 } }],
    [
      "a usage with a string threshold",
      { usage: { window: "fiveHour", threshold: "8", resetsAt: "x" } },
    ],
    ["a claudeCode with a bad status", { claudeCode: { from: "a", to: "b", status: "ok" } }],
    ["a claudeCode missing to", { claudeCode: { from: "a", status: "above" } }],
  ])("rejects %s", (_name, patch) => {
    expect(parseMessage({ ...base, ...patch })).toBeNull();
  });
});

describe("parsePresenceResponse", () => {
  it("parses a browser name and a null name", () => {
    expect(parsePresenceResponse({ browser: "Chrome" })).toEqual({ browser: "Chrome" });
    expect(parsePresenceResponse({ browser: null })).toEqual({ browser: null });
  });

  it.each([null, "x", { browser: 3 }, {}])("rejects %j", (value) => {
    expect(parsePresenceResponse(value)).toBeNull();
  });
});

describe("parseNotifyTestResponse", () => {
  it.each([
    [{ channel: "browser", reason: null }],
    [{ channel: "inpage", reason: null }],
    [{ channel: null, reason: "off" }],
    [{ channel: null, reason: "browser-not-allowed" }],
  ])("parses %j", (value) => {
    expect(parseNotifyTestResponse(value)).toEqual(value);
  });

  it.each([
    null,
    { channel: "sms", reason: null },
    { channel: null, reason: "later" },
    { channel: null },
  ])("rejects %j", (value) => {
    expect(parseNotifyTestResponse(value)).toBeNull();
  });
});

describe("notify event and channel sets", () => {
  it("every preference event and the test event decode; others do not", () => {
    for (const event of [...NOTIFY_PREF_EVENTS, "test"]) {
      expect(parseMessage({ ...base, event, sessionId: null })).not.toBeNull();
    }
    expect(NOTIFY_EVENTS).toEqual([...NOTIFY_PREF_EVENTS, "test"]);
    expect(parseMessage({ ...base, event: "bogus" })).toBeNull();
  });

  it.each([
    ["browser", true],
    ["inpage", true],
    ["auto", false],
    ["", false],
    [null, false],
  ])("a notify channel %j decodes: %s", (channel, ok) => {
    expect(parseMessage({ ...base, channel }) !== null).toBe(ok);
  });

  it("a test response rejects the 'auto' channel (it is a preference, never a delivery)", () => {
    expect(parseNotifyTestResponse({ channel: "auto", reason: null })).toBeNull();
    expect(parseNotifyTestResponse({ channel: "inpage", reason: null })).toEqual({
      channel: "inpage",
      reason: null,
    });
  });
});
