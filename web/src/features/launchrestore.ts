// Pure decisions for the launch dialog's async open-time restore, used only by
// features/launch.ts, its one caller — this module lives beside it (docs/conventions.md
// § Composition roots: a DOM-free decision one controller calls lives in `features/`,
// not `render/`).
import type { Repo } from "../api/launch";
import type { PermissionMode } from "../protocol/session";
import { DEFAULT_EFFORT, effortToCheck, type EffortChoice } from "../sessions/effort";
import { permissionModeToCheck } from "../sessions/permission";

/** The one fallback a repo has no stored model to restore — also `resetForm`'s brand-new-
 * form default (features/launch.ts), so "sonnet" is written in exactly one place. */
export const DEFAULT_MODEL = "sonnet";

/** Which fields the user has changed since the dialog opened. Set by features/launch.ts
 * on a real `change`/`input` DOM event only — a programmatic `setModel`/`setPermissionMode`
 * call (the reset, or this module's own restore) never dispatches one, so this tracks user
 * intent only. */
export interface Touched {
  model: boolean;
  mode: boolean;
  effort: boolean;
  plugin: boolean;
}

/** The field(s) the initial restore should apply. A key is present only when its field is
 * untouched — the caller applies whichever keys exist and leaves the rest of the
 * form as the user left it. */
export interface Restore {
  model?: string;
  mode?: PermissionMode;
  effort?: EffortChoice;
  plugin?: boolean;
}

/** A repo's restore values, unfiltered by `touched` — the one owner of "what would this
 * repo's directory restore to". A clicked Recent (features/launch.ts) always applies
 * all three; `initialRestore` below applies whichever survives the touched filter. */
export function repoRestore(repo: Repo): {
  model: string;
  mode: PermissionMode;
  effort: EffortChoice;
  plugin: boolean;
} {
  return {
    model: repo.lastModel ?? DEFAULT_MODEL,
    mode: permissionModeToCheck(repo.lastPermissionMode),
    effort: effortToCheck(repo.lastEffort),
    plugin: repo.lastPlugin ?? false,
  };
}

type RestoreValues = ReturnType<typeof repoRestore>;

function untouchedOnly(touched: Touched, values: RestoreValues): Restore {
  const restore: Restore = {};
  if (!touched.model) restore.model = values.model;
  if (!touched.mode) restore.mode = values.mode;
  if (!touched.effort) restore.effort = values.effort;
  if (!touched.plugin) restore.plugin = values.plugin;
  return restore;
}

export function initialRestore(touched: Touched, repo: Repo): Restore {
  return untouchedOnly(touched, repoRestore(repo));
}

export function defaultRestore(touched: Touched): Restore {
  return untouchedOnly(touched, {
    model: DEFAULT_MODEL,
    mode: permissionModeToCheck(null),
    effort: DEFAULT_EFFORT,
    plugin: false,
  });
}
