// The cross-feature seam: the session store, the shared
// AppState fields more than one feature reads, a typed event bus, the ordered render
// phases, and render() itself. Pure enough to unit-test (no DOM) — every feature module
// builds on top of this rather than main.ts wiring them together directly.
import { emptyGroupsFields, type Group, type UngroupedLayout } from "./protocol/groups";
import type { ClaudeCodeInfo } from "./protocol/hello";
import type { DocChanged, Snapshot } from "./protocol/messages";
import type { NotifyMessage } from "./protocol/notify";
import {
  type Density,
  PREF_DEFAULTS,
  type Prefs,
  type RailActivity,
  type RailDensity,
  type RailSort,
  type View,
} from "./protocol/prefs";
import type { Session } from "./protocol/session";
import type { ClaudeFamily } from "./protocol/theme";
import type { TerminalInfo } from "./protocol/terminals";
import type { UpdateInfo } from "./protocol/update";
import type { Usage } from "./protocol/usage";
import { SessionStore } from "./sessions/store";
import type { SurfaceKind } from "./terminal/surfaceswitch";

/** The three-way WS connection state — `features/connection.ts`'s domain vocabulary,
 * used widely enough (this module, the reader, the pop-out) that it lives on the seam
 * rather than in a render module none of those other callers otherwise depend on. */
export type ConnectionStatus = "connecting" | "connected" | "reconnecting";

/** Fields more than one feature reads. Each is written by exactly one feature (noted per
 * field) — everything else stays a closure variable inside the feature that owns it. */
export interface AppState {
  view: View; // written only by features/views.ts (from prefs)
  density: Density; // written only by features/views.ts (from prefs)
  terminalShown: boolean;
  railSort: RailSort; // written only by features/rail.ts (from prefs)
  // Both adopted from `prefs`, in features/rail.ts's own
  // `prefs` handler (alongside `railSort` above and `document.body.dataset.railDensity`)
  // even though `railActivity`'s control lives in the Settings dialog.
  railDensity: RailDensity; // written only by features/rail.ts (from prefs)
  railActivity: RailActivity; // written only by features/rail.ts (from prefs)
  hideEnded: boolean;
  // The rail's groups and the Ungrouped section's layout (kb:anchor/ws.groups), adopted only from
  // the `groups` event — never optimistically from a click (kb:adr/rail-groups-daemon-rows-whole-list-broadcast).
  groups: readonly Group[]; // written only by features/groups.ts
  ungrouped: UngroupedLayout; // written only by features/groups.ts
  focusedId: number | null; // written only via app.focus(id)
  connection: ConnectionStatus; // written only by features/connection.ts
}

export interface RenderFrame {
  sessions: readonly Session[];
  now: Date;
  /** `state.connection` verbatim — the reader needs the three-way status to tell
   * "never connected" from "lost connection"; every other reader
   * keeps using the derived `connected` below. */
  connection: ConnectionStatus;
  connected: boolean;
}

export interface AppEvents {
  status: (status: ConnectionStatus) => void; // after state.connection changed
  snapshot: (snapshot: Snapshot) => void; // after store.replaceAll
  prefs: (prefs: Prefs) => void; // snapshot.prefs and every prefs broadcast
  // snapshot.groups/ungrouped and every `groups` broadcast, whole (the prefs pattern).
  groups: (groups: readonly Group[], ungrouped: UngroupedLayout) => void;
  claudeTheme: (family: ClaudeFamily) => void;
  usage: (usage: Usage) => void;
  update: (update: UpdateInfo) => void;
  claudeCode: (claudeCode: ClaudeCodeInfo) => void;
  // WS hello, matched or protocol-mismatched — fires before the mismatch gate, so
  // features/updaterestart.ts can reload instead of showing it
  // (kb:adr/update-restart-reloads-dashboard). Dashboard-only (wsapp.ts's
  // dashboardWsHandlers); the pop-out never emits it. Named to match
  // `WsClientHandlers.onHelloArrived` (ws.ts) end to end, like every other relay in
  // wsapp.ts (`onUpdate` → `"update"`, `onUsage` → `"usage"`, …).
  helloArrived: () => void;
  sessionRemoved: (id: number) => void; // WS sessionRemoved, and a successful DELETE
  focusChanged: (id: number | null) => void; // before the render that follows app.focus
  cancelRenames: () => void; // any trigger that must not let a blur-commit through
  docChanged: (docChanged: DocChanged) => void; // WS docChanged
  terminals: (sessionId: number, rev: number, terminals: readonly TerminalInfo[]) => void;
  // Emitted by features/theme.ts once it has written the `<html>`
  // theme/family attributes — the one signal both features/surfaces.ts's live terminals
  // and features/reader.ts's diagram instances react to, replacing a `deps.surfaces`
  // callback on one side and a per-instance `MutationObserver` on the other.
  themeChanged: () => void;
  surfaceSwitched: (id: number, kind: SurfaceKind) => void;
  notify: (notify: NotifyMessage) => void;
}

export interface App {
  readonly store: SessionStore;
  readonly state: AppState;
  on<E extends keyof AppEvents>(event: E, fn: AppEvents[E]): void;
  emit<E extends keyof AppEvents>(event: E, ...args: Parameters<AppEvents[E]>): void;
  onRender(phase: (frame: RenderFrame) => void): void; // called in registration order
  render(): void; // synchronous: builds the frame, runs every phase
  focus(id: number | null): void; // sets state.focusedId, emits focusChanged (no render)
}

// TS cannot keep a mapped-type's per-key function signature aligned with a generic key
// `E` all the way through storage and invocation (a known limitation, not a real type
// hole here: `on`'s and `emit`'s own signatures above are what callers see, and those
// stay fully checked against `AppEvents`). Internally, listeners are erased to this one
// shape and recovered with a narrow cast at each of the two boundaries below.
type ErasedListener = (...args: never[]) => void;

export function createApp(): App {
  const store = new SessionStore();
  const state: AppState = {
    view: PREF_DEFAULTS.view,
    density: PREF_DEFAULTS.density,
    terminalShown: false,
    railSort: PREF_DEFAULTS.railSort,
    railDensity: PREF_DEFAULTS.railDensity,
    railActivity: PREF_DEFAULTS.railActivity,
    hideEnded: PREF_DEFAULTS.hideEnded,
    ...emptyGroupsFields(),
    focusedId: null,
    connection: "connecting",
  };
  const listeners = new Map<keyof AppEvents, ErasedListener[]>();
  const phases: Array<(frame: RenderFrame) => void> = [];

  function on<E extends keyof AppEvents>(event: E, fn: AppEvents[E]): void {
    const list = listeners.get(event) ?? [];
    list.push(fn as ErasedListener);
    listeners.set(event, list);
  }

  function emit<E extends keyof AppEvents>(event: E, ...args: Parameters<AppEvents[E]>): void {
    const list = listeners.get(event);
    if (!list) return;
    // Each listener is isolated: one that throws is reported and the rest still run.
    for (const fn of list.slice()) {
      try {
        (fn as (...args: Parameters<AppEvents[E]>) => void)(...args);
      } catch (error) {
        console.error(`${event} listener failed:`, error);
      }
    }
  }

  function onRender(phase: (frame: RenderFrame) => void): void {
    phases.push(phase);
  }

  function render(): void {
    const frame: RenderFrame = {
      sessions: store.values(),
      now: new Date(),
      connection: state.connection,
      connected: state.connection === "connected",
    };
    for (const phase of phases) phase(frame);
  }

  function focus(id: number | null): void {
    state.focusedId = id;
    emit("focusChanged", id);
  }

  return { store, state, on, emit, onRender, render, focus };
}

export function applyRemoved(app: App, id: number): void {
  app.store.remove(id);
  app.emit("sessionRemoved", id);
  app.render();
}
