import { describe, expect, it } from "vitest";
import type { NotifyMessage } from "../protocol/notify";
import { composeNotice, permissionView, stripeToken, testResultText } from "./notifycopy";

const NOW = new Date(2026, 11, 1, 9, 0);

function msg(patch: Partial<NotifyMessage>): NotifyMessage {
  return {
    type: "notify",
    id: "n",
    event: "permission",
    channel: "inpage",
    sound: false,
    sessionId: 1,
    error: null,
    usage: null,
    claudeCode: null,
    ...patch,
  };
}

describe("composeNotice — session events", () => {
  it.each([
    ["permission", "Waiting for permission"],
    ["turnFinished", "Turn finished"],
    ["sessionEnded", "Session ended"],
  ] as const)("%s titles %s with the session name as body", (event, title) => {
    expect(composeNotice(msg({ event }), "api", NOW)).toEqual({ title, body: "api" });
  });

  it("a session gone from state reads 'a session'", () => {
    expect(composeNotice(msg({}), null, NOW)?.body).toBe("a session");
  });

  it("turnFailed appends the error, or 'error' when absent", () => {
    expect(composeNotice(msg({ event: "turnFailed", error: "rate_limit" }), "api", NOW)).toEqual({
      title: "Turn failed",
      body: "api · rate_limit",
    });
    expect(composeNotice(msg({ event: "turnFailed" }), "api", NOW)?.body).toBe("api · error");
  });
});

describe("composeNotice — usage, update and test", () => {
  const resetsAt = new Date(2026, 11, 1, 14, 20).toISOString();

  it.each([
    ["fiveHour", "5-hour usage at 80%"],
    ["sevenDay", "Weekly usage at 80%"],
  ] as const)("%s threshold crossing, reset time bare", (window, title) => {
    expect(
      composeNotice(msg({ event: window, usage: { window, threshold: 80, resetsAt } }), null, NOW),
    ).toEqual({ title, body: "Resets at 14:20" });
  });

  it.each([
    ["fiveHour", "5-hour limit reset"],
    ["sevenDay", "Weekly limit reset"],
  ] as const)("limitReset for %s", (window, title) => {
    expect(
      composeNotice(
        msg({ event: "limitReset", usage: { window, threshold: null, resetsAt } }),
        null,
        NOW,
      ),
    ).toEqual({ title, body: "Sessions can run again" });
  });

  it("a usage or update event without its facts yields null", () => {
    expect(composeNotice(msg({ event: "fiveHour" }), null, NOW)).toBeNull();
    expect(composeNotice(msg({ event: "claudeUpdated" }), null, NOW)).toBeNull();
  });

  it.each([
    ["verified", "2.1.1 → 2.1.2 · verified"],
    ["below", "2.1.1 → 2.1.2 · not verified by Muster yet"],
    ["above", "2.1.1 → 2.1.2 · not verified by Muster yet"],
  ] as const)("claudeUpdated %s", (status, body) => {
    expect(
      composeNotice(
        msg({ event: "claudeUpdated", claudeCode: { from: "2.1.1", to: "2.1.2", status } }),
        null,
        NOW,
      ),
    ).toEqual({ title: "Claude Code updated", body });
  });

  it("test needs no facts", () => {
    expect(composeNotice(msg({ event: "test", sessionId: null }), null, NOW)).toEqual({
      title: "Test notification",
      body: "Muster notifications are working",
    });
  });
});

describe("stripeToken", () => {
  it.each([
    ["permission", "amber"],
    ["turnFailed", "rose"],
    ["turnFinished", "idle"],
    ["sessionEnded", "idle"],
    ["fiveHour", "fg-muted"],
    ["claudeUpdated", "fg-muted"],
    ["test", "fg-muted"],
  ] as const)("%s -> %s", (event, token) => {
    expect(stripeToken(event)).toBe(token);
  });
});

describe("permissionView", () => {
  it.each([
    ["granted", "Allowed", false],
    ["default", "Not asked yet", true],
    ["denied", "Blocked", false],
    ["unsupported", "Blocked", false],
  ] as const)("%s -> %s, Allow button %s", (permission, state, showAllow) => {
    expect(permissionView(permission, "Chrome")).toMatchObject({
      state,
      showAllow,
      browser: "Chrome",
    });
  });

  it("names the browser 'Browser' until the daemon has", () => {
    expect(permissionView("granted", null).browser).toBe("Browser");
  });

  it("each blocked cause carries its own note; 'not asked yet' has none", () => {
    expect(permissionView("denied", null).note).not.toBe(permissionView("unsupported", null).note);
    expect(permissionView("default", null).note).toBe("");
  });
});

describe("testResultText", () => {
  it.each([
    [null, ""],
    [{ channel: "browser", reason: null }, "Sent through the browser"],
    [{ channel: "inpage", reason: null }, "Shown in page"],
    [{ channel: null, reason: "off" }, "Not sent — notifications are off"],
    [
      { channel: null, reason: "browser-not-allowed" },
      "Not sent — the browser has not allowed notifications",
    ],
  ] as const)("%j -> %s", (result, text) => {
    expect(testResultText(result as Parameters<typeof testResultText>[0])).toBe(text);
  });
});
