import { describe, expect, it } from "vitest";
import { formatResets, formatResetsTitle } from "./format";
import type { ModelWindow, UsageBucket as UsageBucketSource } from "../protocol/usage";
import {
  buildUsageBucketViewModel,
  modelWeekOptions,
  modelWeekStale,
  selectNeedsRebuild,
} from "./usage";

// `formatResets` (which this derivation delegates to for `resetsText`) renders using
// the *local* timezone, while the daemon ships UTC RFC3339Nano — same `localIso` idiom as
// format.test.ts, so these fixtures are correct under any CI/dev machine's timezone.
function localIso(year: number, month: number, day: number, hour = 0, minute = 0): string {
  return new Date(year, month, day, hour, minute).toISOString();
}

const NOW = new Date(localIso(2026, 7, 23, 9, 0));

function bucket(overrides: Partial<UsageBucketSource> = {}): UsageBucketSource {
  return { usedPct: 42, resetsAt: localIso(2026, 7, 23, 11, 0), ...overrides };
}

describe("buildUsageBucketViewModel — honesty rule 1 (design-system §6.1): null never derives a percentage or track", () => {
  it("is 'unknown' with no fill/resets/warn for a null bucket (pre-hello state, or a daemon restart)", () => {
    const vm = buildUsageBucketViewModel(null, NOW);
    expect(vm.percentText).toBe("unknown");
    expect(vm.warn).toBe(false);
    expect(vm.fillPercent).toBeNull();
    expect(vm.resetsText).toBeNull();
    expect(vm.resetsTitle).toBeNull();
  });

  it("is a true no-op regardless of the current time — no time-dependent path taken when the bucket is null", () => {
    expect(buildUsageBucketViewModel(null, new Date("2000-01-01T00:00:00Z"))).toEqual(
      buildUsageBucketViewModel(null, new Date("2099-01-01T00:00:00Z")),
    );
  });
});

describe("buildUsageBucketViewModel — a reset in the past reads unknown (kb:adr/usage-past-reset-reads-unknown)", () => {
  const UNKNOWN = {
    percentText: "unknown",
    warn: false,
    fillPercent: null,
    resetsText: null,
    resetsTitle: null,
  };

  it("W1: is unknown with no fill, resets or warn when resetsAt is before now, whatever the percentage", () => {
    for (const usedPct of [0, 42, 61.2, 100]) {
      const past = bucket({ usedPct, resetsAt: new Date(NOW.getTime() - 1).toISOString() });
      expect(buildUsageBucketViewModel(past, NOW)).toEqual(UNKNOWN);
    }
  });

  it.each([
    ["equal to now", 0],
    ["one second after now", 1000],
    ["hours after now", 2 * 3600 * 1000],
  ])("W2: stays a percentage when resetsAt is %s", (_label, offsetMs) => {
    const vm = buildUsageBucketViewModel(
      bucket({ usedPct: 61.2, resetsAt: new Date(NOW.getTime() + offsetMs).toISOString() }),
      NOW,
    );
    expect(vm.percentText).toBe("61%");
    expect(vm.fillPercent).toBe(61);
    expect(vm.warn).toBe(true);
    expect(vm.resetsText).not.toBeNull();
  });

  it("turns unknown as the clock passes the reset: same bucket, later now", () => {
    const b = bucket({ resetsAt: new Date(NOW.getTime() + 1000).toISOString() });
    expect(buildUsageBucketViewModel(b, NOW).percentText).toBe("42%");
    expect(buildUsageBucketViewModel(b, new Date(NOW.getTime() + 1001))).toEqual(UNKNOWN);
  });
});

describe("buildUsageBucketViewModel — known bucket", () => {
  it("rounds usedPct for display and carries formatResets' bracketed text, with no '· ' prefix, and the hover title", () => {
    const source = bucket({ usedPct: 61.2 });
    const vm = buildUsageBucketViewModel(source, NOW);
    expect(vm.percentText).toBe("61%");
    expect(vm.fillPercent).toBe(61);
    expect(vm.resetsText).toBe(formatResets(source.resetsAt, NOW));
    expect(vm.resetsText?.startsWith("(")).toBe(true);
    expect(vm.resetsTitle).toBe(formatResetsTitle(source.resetsAt));
  });

  it("rounds the boundary values 0 and 99.6 correctly (0% and 100%, never blank)", () => {
    expect(buildUsageBucketViewModel(bucket({ usedPct: 0 }), NOW).percentText).toBe("0%");
    expect(buildUsageBucketViewModel(bucket({ usedPct: 0 }), NOW).fillPercent).toBe(0);
    expect(buildUsageBucketViewModel(bucket({ usedPct: 99.6 }), NOW).percentText).toBe("100%");
    expect(buildUsageBucketViewModel(bucket({ usedPct: 99.6 }), NOW).fillPercent).toBe(100);
  });

  // design-system §5 "Gauge thresholds": compared against the raw (unrounded) usedPct,
  // never the display-rounded one — a bar reading "60%" on screen only because 59.6
  // rounded up must not also claim the threshold.
  it("applies the 'warn' modifier at or above the 60% threshold and omits it below", () => {
    expect(buildUsageBucketViewModel(bucket({ usedPct: 59.9 }), NOW).warn).toBe(false);
    expect(buildUsageBucketViewModel(bucket({ usedPct: 60 }), NOW).warn).toBe(true);
    expect(buildUsageBucketViewModel(bucket({ usedPct: 61.2 }), NOW).warn).toBe(true);
  });

  it("never carries 'warn' when a rounded-up display percent reaches 60 but the raw usedPct is still below the threshold", () => {
    // 59.6 rounds to "60%" on screen but must not warn — the threshold reads the raw value.
    const vm = buildUsageBucketViewModel(bucket({ usedPct: 59.6 }), NOW);
    expect(vm.percentText).toBe("60%");
    expect(vm.warn).toBe(false);
  });
});

describe("modelWeekOptions — the model-week select's options from modelScoped and the pref", () => {
  const win = (displayName: string): ModelWindow => ({
    displayName,
    usedPct: 10,
    resetsAt: "2026-09-01T13:59:59Z",
  });
  const fable = win("Fable");
  const opus = win("Opus");

  it.each<
    [
      string,
      readonly ModelWindow[] | null | undefined,
      string[],
      boolean,
      boolean,
      ModelWindow | null,
    ]
  >([
    ["null: only the pref, disabled single option", null, ["Fable"], false, false, null],
    ["undefined (pre-plan payload) reads as null", undefined, ["Fable"], false, false, null],
    ["empty list (fetched, nothing scoped)", [], ["Fable"], false, false, null],
    [
      "list holding the pref: its bucket is selected",
      [opus, fable],
      ["Opus", "Fable"],
      false,
      true,
      fable,
    ],
    [
      "list lacking the pref: placeholder prepended, no bucket",
      [opus],
      ["Fable", "Opus"],
      true,
      true,
      null,
    ],
  ])("%s", (_name, scoped, names, placeholderNeeded, hasWindows, bucket) => {
    expect(modelWeekOptions(scoped, "Fable")).toEqual({
      names,
      placeholderNeeded,
      hasWindows,
      bucket,
    });
  });
});

describe("selectNeedsRebuild — when the select's option list must be rebuilt", () => {
  const built = (names: string[], placeholderNeeded = false) => ({ names, placeholderNeeded });
  it.each<[string, ReturnType<typeof built>, ReturnType<typeof built>, boolean]>([
    ["unchanged list", built(["A", "B"]), built(["A", "B"]), false],
    [
      "unchanged single name (loading to loaded flips disabled only)",
      built(["A"]),
      built(["A"]),
      false,
    ],
    ["a name added", built(["A"]), built(["A", "B"]), true],
    ["a name dropped", built(["A", "B"]), built(["A"]), true],
    ["same length, a name changed", built(["A", "B"]), built(["A", "C"]), true],
    ["same names, order changed", built(["A", "B"]), built(["B", "A"]), true],
    ["placeholder appears with the names unchanged", built(["A"]), built(["A"], true), true],
    ["placeholder goes with the names unchanged", built(["A"], true), built(["A"]), true],
  ])("%s", (_name, prev, next, rebuild) => {
    expect(selectNeedsRebuild(prev, next)).toBe(rebuild);
  });
});

describe("modelWeekStale — the stale flag and title from the fetch error", () => {
  it.each<[string, string | null | undefined, { stale: boolean; title: string | null }]>([
    ["null: fresh", null, { stale: false, title: null }],
    ["undefined: fresh", undefined, { stale: false, title: null }],
    ["no-credentials", "no-credentials", { stale: true, title: "no-credentials" }],
    ["unauthorized", "unauthorized", { stale: true, title: "unauthorized" }],
    ["unreachable", "unreachable", { stale: true, title: "unreachable" }],
  ])("%s", (_name, error, view) => {
    expect(modelWeekStale(error)).toEqual(view);
  });
});
