// Pure derivation for one masthead usage bucket's readout (design-system §5 "Gauge
// thresholds"; §6.1 honesty rule) — one derivation, one renderer (render/masthead.ts's
// `renderUsageBucket`), matching `sessions/context.ts`'s `buildContextRowViewModel` /
// `render/context.ts` pair for the context gauge. `#usage-5h`,
// `#usage-7d` and `#usage-model-week`'s own percent/bar/resets slice all share this same
// shape — a `UsageBucket` and a `ModelWindow` (protocol/usage.ts) carry the same
// `usedPct`/`resetsAt` pair, just from two different daemon sources; `ModelWindow` is
// structurally a `UsageBucket` plus `displayName`, so both pass here unchanged.
import type { ModelWindow, UsageBucket } from "../protocol/usage";
import { formatResets, formatResetsTitle, GAUGE_WARN_THRESHOLD, remainingSeconds } from "./format";

export interface UsageBucketViewModel {
  percentText: string;
  /** design-system §5 "Gauge thresholds": raw (unrounded) `usedPct` >= 60. Always false
   * when unknown. */
  warn: boolean;
  /** Rounded, display-only. `null` iff the bucket is unknown — honesty rule 1: no track
   * at all, never a 0%-filled one. */
  fillPercent: number | null;
  /** `null` iff the bucket is unknown. */
  resetsText: string | null;
  resetsTitle: string | null;
}

const UNKNOWN_VIEW_MODEL: UsageBucketViewModel = {
  percentText: "unknown",
  warn: false,
  fillPercent: null,
  resetsText: null,
  resetsTitle: null,
};

function resetHasPassed(bucket: UsageBucket, now: Date): boolean {
  return remainingSeconds(bucket.resetsAt, now) < 0;
}

export function buildUsageBucketViewModel(
  bucket: UsageBucket | null,
  now: Date,
): UsageBucketViewModel {
  if (!bucket || resetHasPassed(bucket, now)) return UNKNOWN_VIEW_MODEL;
  const pct = Math.round(bucket.usedPct);
  return {
    percentText: `${pct}%`,
    warn: bucket.usedPct >= GAUGE_WARN_THRESHOLD,
    fillPercent: pct,
    resetsText: formatResets(bucket.resetsAt, now),
    resetsTitle: formatResetsTitle(bucket.resetsAt),
  };
}

export interface ModelWeekOptions {
  names: string[];
  placeholderNeeded: boolean;
  hasWindows: boolean;
  bucket: ModelWindow | null;
}

export function modelWeekOptions(
  modelScoped: readonly ModelWindow[] | null | undefined,
  selectedModel: string,
): ModelWeekOptions {
  const windows = modelScoped ?? null;
  const hasWindows = windows !== null && windows.length > 0;
  const rawNames = hasWindows ? windows.map((w) => w.displayName) : [selectedModel];
  const placeholderNeeded = hasWindows && !rawNames.includes(selectedModel);
  return {
    names: placeholderNeeded ? [selectedModel, ...rawNames] : rawNames,
    placeholderNeeded,
    hasWindows,
    bucket: windows?.find((w) => w.displayName === selectedModel) ?? null,
  };
}

export interface ModelWeekBuilt {
  names: readonly string[];
  placeholderNeeded: boolean;
}

export function selectNeedsRebuild(prev: ModelWeekBuilt, next: ModelWeekBuilt): boolean {
  return (
    prev.placeholderNeeded !== next.placeholderNeeded ||
    prev.names.length !== next.names.length ||
    prev.names.some((name, i) => name !== next.names[i])
  );
}

export function modelWeekStale(error: string | null | undefined): {
  stale: boolean;
  title: string | null;
} {
  const title = error ?? null;
  return { stale: title !== null, title };
}
