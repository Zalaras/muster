// Wire type and parser for one `Session` (docs/protocol.md, kb:anchor/ws.session) — one of
// the protocol/ concept modules, each owning one wire concept's type and parser;
// `decode.ts` holds the primitives every one of them shares.

import {
  asInteger,
  asNumber,
  isNullableString,
  isRecord,
  parseListOf,
  parseNullable,
} from "./decode";

export const SESSION_STATES = [
  "started",
  "planning",
  "working",
  "needs_input",
  "failed",
  "idle",
] as const;
export type SessionState = (typeof SESSION_STATES)[number];

export const ATTENTION_REASONS = ["permission", "idle"] as const;
export type AttentionReason = (typeof ATTENTION_REASONS)[number];

export interface SessionAttention {
  reason: AttentionReason;
  since: string;
}

export interface SessionFailure {
  error: string;
  message: string;
}

export interface SessionRepo {
  name: string;
  branch: string | null;
  isWorktree: boolean;
}

// kb:anchor/ws.session: where Claude is working when that is a different checkout from the
// launch `directory`. `repo` is null for a directory that is not a git checkout (or has a
// detached HEAD) — the card then shows the directory's basename.
export interface ClaudeLocation {
  directory: string;
  repo: SessionRepo | null;
}

export interface AddedDirectory {
  directory: string;
  repo: SessionRepo | null;
}

export interface SessionModelInfo {
  id: string;
  displayName: string;
}

export const PERMISSION_MODE_SOURCES = ["seed", "hook"] as const;
export type PermissionModeSource = (typeof PERMISSION_MODE_SOURCES)[number];

export interface PermissionModeInfo {
  value: string;
  source: PermissionModeSource;
}

// kb:anchor/sessions.create: the accepted wire values for `permissionMode` on `POST
// /api/sessions`, in dialog/cycle order. `default` is Claude Code's manual mode (the UI
// labels it "manual"); one source for both the request union and the launch dialog's radio
// guard, so they can't drift apart. `bypassPermissions` (UI label "bypass") joined this set
// 2026-09-27 (kb:adr/launch-bypass-offered-with-danger-guardrails) — offered in the danger
// family, never restored as a directory's default (kb:adr/launch-bypass-never-restored-as-default,
// sessions/permission.ts's `permissionModeToCheck`).
export const PERMISSION_MODES = [
  "default",
  "acceptEdits",
  "plan",
  "auto",
  "bypassPermissions",
] as const;
export type PermissionMode = (typeof PERMISSION_MODES)[number];

export function isPermissionMode(value: unknown): value is PermissionMode {
  return (PERMISSION_MODES as readonly unknown[]).includes(value);
}

export const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"] as const;
export type EffortLevel = (typeof EFFORT_LEVELS)[number];

export function isEffortLevel(value: unknown): value is EffortLevel {
  return (EFFORT_LEVELS as readonly unknown[]).includes(value);
}

export interface SessionEffort {
  level: string | null;
}

export interface EffortWarning {
  requested: string;
  actual: string | null;
  model: string | null;
}

export interface SessionCache {
  expiresAt: string;
  ttlSeconds: number;
}

export interface SessionContext {
  usedPct: number | null;
  totalInputTokens: number | null;
  windowSize: number | null;
  compactions: number;
}

// kb:anchor/ws.session: the plan the transcript scan derived.
// `null` until a transcript of this session has named a plan (never entered plan mode);
// once non-null it is never null again for the row's lifetime — a scan that finds no plan
// (a `/clear`'s fresh transcript, a deleted transcript) keeps the path and re-checks
// `exists`, and only a scan that names a plan replaces it (kb:adr/reader-plan-sticky-once-named).
// `exists: false` means the path is known but no file is there: plan mode entered with
// nothing written yet, or the file was since deleted.
export interface SessionPlan {
  path: string;
  exists: boolean;
}

export interface SessionClaudeVersion {
  running: string;
  behind: boolean;
}

// Full shape per kb:anchor/ws.session; parseSession below validates every field rather
// than trusting the daemon.
export interface Session {
  id: number;
  title: string | null;
  state: SessionState;
  stateSince: string;
  alive: boolean;
  endedAt: string | null;
  attention: SessionAttention | null;
  failure: SessionFailure | null;
  directory: string;
  repo: SessionRepo | null;
  // kb:anchor/ws.session: non-null only while Claude works in a different checkout from
  // `directory` (kb:adr/lifecycle-card-shows-launch-directory-marks-claude-elsewhere).
  // Display-only: nothing but the `↳` readouts reads it.
  claudeLocation: ClaudeLocation | null;
  addedDirs: AddedDirectory[];
  model: SessionModelInfo | null;
  permissionMode: PermissionModeInfo;
  context: SessionContext;
  cache: SessionCache | null;
  lastActivity: string | null;
  // kb:anchor/ws.session: background tasks (subagents, backgrounded shells) the latest Stop
  // reported running. Display-only; the UI hides it for a dead session.
  backgroundTasks: number;
  claudeSessionId: string | null;
  scratchpadDir: string | null;
  tmuxTarget: string;
  // kb:anchor/ws.session: true iff the launch created this directory's repo row —
  // drives the trust-prompt vs. no-signal honesty note client-side.
  firstLaunchHere: boolean;
  createdAt: string;
  // kb:anchor/ws.session: the rail's user-owned order. Required on every
  // wire Session (never null, both fields ship together) — unlike `model`/`usageModel`'s
  // "absent key defaults" pattern, no daemon version predates this field (the
  // daemon and client shipped it together), so parseSession below rejects a
  // session missing either field rather than defaulting it.
  pinned: boolean;
  railPos: number;
  // kb:anchor/ws.session: the user's rename via `PUT
  // /api/sessions/{id}/title`; `null` means no override. `title` above is already the
  // daemon's precedence-resolved DISPLAY title (titleOverride when non-null, else
  // Claude's last-known name) — a client renders `title` and reads this field only to
  // decide whether "clear" means anything (sessions/rename.ts's `titleCommand`).
  // Required on every wire Session, same "daemon and client shipped it together" reasoning as
  // pinned/railPos above.
  titleOverride: string | null;
  note: string | null;
  // kb:anchor/ws.session: additive, no protocol bump
  // (kb:adr/connection-protocol-bumps-only-on-shape-change) — but required on every wire
  // Session all the same, same "daemon and client shipped it together" reasoning as
  // pinned/railPos/titleOverride above.
  plan: SessionPlan | null;
  // kb:anchor/ws.session: true iff the turn closed
  // while no terminal client was attached to this session on either surface and nobody
  // has attached since. INV: unread ⇒ state == "idle". Required on every wire Session,
  // same "daemon and client shipped it together" reasoning as pinned/railPos/titleOverride/plan
  // above.
  unread: boolean;
  // kb:anchor/ws.session: the user's most recent
  // prompt, truncated to 200 chars; `null` until a first prompt and again after `/clear`.
  // Display-only — never logged (kb:adr/rail-activity-line-turn-aware-default-with-pref).
  // Same "ship together" reasoning as `unread` above.
  lastPrompt: string | null;
  // kb:anchor/ws.session: the rail group this session belongs to (kb:anchor/ws.groups);
  // `null` is the Ungrouped section. Required on every wire Session, same "daemon and client
  // shipped it together" reasoning as pinned/railPos above. A value naming no known group is
  // tolerated — the rail renders that card in Ungrouped until the next `groups` message
  // (sessions/sections.ts).
  groupId: number | null;
  effort: SessionEffort | null;
  effortWarning: EffortWarning | null;
  claudeVersion: SessionClaudeVersion | null;
  restartPending: boolean;
  plugin: boolean;
}

function isSessionState(value: unknown): value is SessionState {
  return (SESSION_STATES as readonly unknown[]).includes(value);
}

function isAttentionReason(value: unknown): value is AttentionReason {
  return (ATTENTION_REASONS as readonly unknown[]).includes(value);
}

function parseAttention(value: unknown): SessionAttention | null {
  if (!isRecord(value)) return null;
  const reason = value["reason"];
  const since = value["since"];
  if (!isAttentionReason(reason)) return null;
  if (typeof since !== "string") return null;
  return { reason, since };
}

function parseFailure(value: unknown): SessionFailure | null {
  if (!isRecord(value)) return null;
  const error = value["error"];
  const message = value["message"];
  if (typeof error !== "string" || typeof message !== "string") return null;
  return { error, message };
}

function parseRepoInfo(value: unknown): SessionRepo | null {
  if (!isRecord(value)) return null;
  const name = value["name"];
  const branch = value["branch"];
  const isWorktree = value["isWorktree"];
  if (typeof name !== "string") return null;
  if (!isNullableString(branch)) return null;
  if (typeof isWorktree !== "boolean") return null;
  return { name, branch, isWorktree };
}

function parseClaudeLocation(value: unknown): ClaudeLocation | null {
  if (!isRecord(value)) return null;
  const directory = value["directory"];
  if (typeof directory !== "string") return null;
  const repo = parseNullable(value["repo"], parseRepoInfo);
  if (repo === undefined) return null;
  return { directory, repo };
}

// Exported: usage.ts's `parseUsage` decodes the same shape for `Usage.model`
// (kb:anchor/ws.usage) rather than keeping its own copy.
export function parseModelInfo(value: unknown): SessionModelInfo | null {
  if (!isRecord(value)) return null;
  const id = value["id"];
  const displayName = value["displayName"];
  if (typeof id !== "string" || typeof displayName !== "string") return null;
  return { id, displayName };
}

function isPermissionModeSource(value: unknown): value is PermissionModeSource {
  return (PERMISSION_MODE_SOURCES as readonly unknown[]).includes(value);
}

function parsePermissionModeInfo(value: unknown): PermissionModeInfo | null {
  if (!isRecord(value)) return null;
  const modeValue = value["value"];
  const source = value["source"];
  if (typeof modeValue !== "string") return null;
  if (!isPermissionModeSource(source)) return null;
  return { value: modeValue, source };
}

function parseContext(value: unknown): SessionContext | null {
  if (!isRecord(value)) return null;
  const usedPct = parseNullable(value["usedPct"], asNumber);
  const totalInputTokens = parseNullable(value["totalInputTokens"], asNumber);
  const windowSize = parseNullable(value["windowSize"], asNumber);
  const compactions = value["compactions"];
  if (usedPct === undefined || totalInputTokens === undefined || windowSize === undefined)
    return null;
  if (typeof compactions !== "number") return null;
  return { usedPct, totalInputTokens, windowSize, compactions };
}

function parseCache(value: unknown): SessionCache | null {
  if (!isRecord(value)) return null;
  const expiresAt = value["expiresAt"];
  const ttlSeconds = value["ttlSeconds"];
  if (typeof expiresAt !== "string" || Number.isNaN(Date.parse(expiresAt))) return null;
  if (typeof ttlSeconds !== "number" || !Number.isInteger(ttlSeconds) || ttlSeconds <= 0)
    return null;
  return { expiresAt, ttlSeconds };
}

function parseSessionEffort(value: unknown): SessionEffort | null {
  if (!isRecord(value)) return null;
  const level = value["level"];
  if (!isNullableString(level)) return null;
  return { level };
}

function parseEffortWarning(value: unknown): EffortWarning | null {
  if (!isRecord(value)) return null;
  const requested = value["requested"];
  const actual = value["actual"];
  const model = value["model"];
  if (typeof requested !== "string") return null;
  if (!isNullableString(actual)) return null;
  if (!isNullableString(model)) return null;
  return { requested, actual, model };
}

function parseSessionClaudeVersion(value: unknown): SessionClaudeVersion | null {
  if (!isRecord(value)) return null;
  const running = value["running"];
  const behind = value["behind"];
  if (typeof running !== "string" || running === "") return null;
  if (typeof behind !== "boolean") return null;
  return { running, behind };
}

function parseSessionPlan(value: unknown): SessionPlan | null {
  if (!isRecord(value)) return null;
  const path = value["path"];
  const exists = value["exists"];
  if (typeof path !== "string") return null;
  if (typeof exists !== "boolean") return null;
  return { path, exists };
}

/** Validates one Session object per kb:anchor/ws.session. Every field is read-checked;
 * an unrecognized field name or type anywhere in the object rejects the whole session
 * (the caller drops the snapshot/upsert rather than render a half-formed card).
 *
 * Scores 36 on cognitive complexity (adding `unread`/
 * `lastPrompt`'s two guards), but every point is a flat `return null` guard at zero
 * nesting — the score tracks the wire object's field count, not any tangle. Splitting
 * it would scatter the "any bad field rejects the whole session" invariant across
 * several functions, where no single reader or test sees it whole. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: flat per-field guards; a split strands the all-or-nothing invariant
export function parseSession(value: unknown): Session | null {
  if (!isRecord(value)) return null;

  const id = value["id"];
  const title = value["title"];
  const state = value["state"];
  const stateSince = value["stateSince"];
  const alive = value["alive"];
  const endedAt = value["endedAt"];
  const rawAttention = value["attention"];
  const rawFailure = value["failure"];
  const directory = value["directory"];
  const rawRepo = value["repo"];
  // An older daemon omits the key; absent reads as "not moved" rather than rejecting the
  // whole session (the one field here that is not required — kb:anchor/ws.session).
  const rawClaudeLocation = value["claudeLocation"] ?? null;
  const rawAddedDirs = value["addedDirs"];
  const rawModel = value["model"];
  const lastActivity = value["lastActivity"];
  const backgroundTasks = value["backgroundTasks"];
  const claudeSessionId = value["claudeSessionId"];
  const scratchpadDir = value["scratchpadDir"];
  const tmuxTarget = value["tmuxTarget"];
  const firstLaunchHere = value["firstLaunchHere"];
  const createdAt = value["createdAt"];
  const pinned = value["pinned"];
  const railPos = value["railPos"];
  const titleOverride = value["titleOverride"];
  const note = value["note"];
  const rawPlan = value["plan"];
  const unread = value["unread"];
  const lastPrompt = value["lastPrompt"];
  const groupId = value["groupId"];
  const rawEffort = value["effort"];
  const rawEffortWarning = value["effortWarning"];
  const rawClaudeVersion = value["claudeVersion"];
  const restartPending = value["restartPending"];
  const plugin = value["plugin"];

  if (typeof id !== "number") return null;
  if (!isNullableString(title)) return null;
  if (!isSessionState(state)) return null;
  if (typeof stateSince !== "string") return null;
  if (typeof alive !== "boolean") return null;
  if (!isNullableString(endedAt)) return null;

  const attention = parseNullable(rawAttention, parseAttention);
  if (attention === undefined) return null;

  const failure = parseNullable(rawFailure, parseFailure);
  if (failure === undefined) return null;

  if (typeof directory !== "string") return null;

  const repo = parseNullable(rawRepo, parseRepoInfo);
  if (repo === undefined) return null;

  const claudeLocation = parseNullable(rawClaudeLocation, parseClaudeLocation);
  if (claudeLocation === undefined) return null;

  const addedDirs = parseListOf(rawAddedDirs, parseClaudeLocation);
  if (addedDirs === null) return null;

  const model = parseNullable(rawModel, parseModelInfo);
  if (model === undefined) return null;

  const permissionMode = parsePermissionModeInfo(value["permissionMode"]);
  if (!permissionMode) return null;

  const context = parseContext(value["context"]);
  if (!context) return null;

  const cache = parseNullable(value["cache"], parseCache);
  if (cache === undefined) return null;

  if (!isNullableString(lastActivity)) return null;
  // Range-checked, unlike compactions/railPos: kb:anchor/ws.session types this "integer >= 0", so a bad count is a wire error, not a value to render.
  if (
    typeof backgroundTasks !== "number" ||
    !Number.isInteger(backgroundTasks) ||
    backgroundTasks < 0
  )
    return null;
  if (!isNullableString(claudeSessionId)) return null;
  if (!isNullableString(scratchpadDir)) return null;
  if (typeof tmuxTarget !== "string") return null;
  if (typeof firstLaunchHere !== "boolean") return null;
  if (typeof createdAt !== "string") return null;
  if (typeof pinned !== "boolean") return null;
  if (typeof railPos !== "number") return null;
  if (!isNullableString(titleOverride)) return null;
  if (!isNullableString(note)) return null;

  const plan = parseNullable(rawPlan, parseSessionPlan);
  if (plan === undefined) return null;

  if (typeof unread !== "boolean") return null;
  if (!isNullableString(lastPrompt)) return null;
  const parsedGroupId = parseNullable(groupId, asInteger);
  if (parsedGroupId === undefined) return null;

  const effort = parseNullable(rawEffort, parseSessionEffort);
  if (effort === undefined) return null;
  const effortWarning = parseNullable(rawEffortWarning, parseEffortWarning);
  if (effortWarning === undefined) return null;

  const claudeVersion = parseNullable(rawClaudeVersion, parseSessionClaudeVersion);
  if (claudeVersion === undefined) return null;
  if (typeof restartPending !== "boolean") return null;
  if (typeof plugin !== "boolean") return null;

  return {
    id,
    title,
    state,
    stateSince,
    alive,
    endedAt,
    attention,
    failure,
    directory,
    repo,
    claudeLocation,
    addedDirs,
    model,
    permissionMode,
    context,
    cache,
    lastActivity,
    backgroundTasks,
    claudeSessionId,
    scratchpadDir,
    tmuxTarget,
    firstLaunchHere,
    createdAt,
    pinned,
    railPos,
    titleOverride,
    note,
    plan,
    unread,
    lastPrompt,
    groupId: parsedGroupId,
    effort,
    effortWarning,
    claudeVersion,
    restartPending,
    plugin,
  };
}
