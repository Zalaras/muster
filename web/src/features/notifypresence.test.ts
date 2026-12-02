import { describe, expect, it, vi } from "vitest";
import { createPresenceReporter, newTabId, type PresenceValues } from "./notifypresence";

const v: PresenceValues = { visible: true, focused: true, permission: "granted" };

describe("createPresenceReporter", () => {
  it("sends the first values, then nothing while they are unchanged", () => {
    const send = vi.fn();
    const reporter = createPresenceReporter(send);
    reporter.check(v);
    reporter.check({ ...v });
    expect(send).toHaveBeenCalledExactlyOnceWith(v);
  });

  it.each([{ visible: false }, { focused: false }, { permission: "denied" as const }])(
    "sends when %j changes",
    (patch) => {
      const send = vi.fn();
      const reporter = createPresenceReporter(send);
      reporter.check(v);
      reporter.check({ ...v, ...patch });
      expect(send).toHaveBeenCalledTimes(2);
      expect(send).toHaveBeenLastCalledWith({ ...v, ...patch });
    },
  );

  it("force resends unchanged values (a hello after reconnect)", () => {
    const send = vi.fn();
    const reporter = createPresenceReporter(send);
    reporter.check(v);
    reporter.check(v, true);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("a later check after a forced send is deduped against it", () => {
    const send = vi.fn();
    const reporter = createPresenceReporter(send);
    reporter.check(v, true);
    reporter.check(v);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("dedupes against a copy, not the caller's mutable object", () => {
    const send = vi.fn();
    const reporter = createPresenceReporter(send);
    const mutable = { ...v };
    reporter.check(mutable);
    mutable.visible = false;
    reporter.check({ ...v });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("newTabId", () => {
  it("is 8-64 characters of [A-Za-z0-9-] and differs per call", () => {
    const a = newTabId();
    expect(a).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(newTabId()).not.toBe(a);
  });

  it("falls back when crypto.randomUUID is unavailable", () => {
    vi.stubGlobal("crypto", {});
    try {
      expect(newTabId()).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
