// The Tiles view: a tab per group over a capped grid of that tab's live sessions, an off-screen
// row for the rest, an inbox and a Tiles ⋯ menu (kb:adr/tiles-group-tabs-capped-grid-off-screen-row).
// Owns the per-window, client-only state — each tab's grid, the chosen tab, the active and
// maximised tiles (kb:adr/tiles-order-ephemeral-per-window); never synced, never a prefs field.
// What a pass shows is `sessions/tilesview.ts`'s pure derivation, computed in render phase 5 so
// `liveIds` is current when `surfaces` diffs its sockets in phase 7; `renderView` (phase 10) only
// draws it.
//
// `deps.getSurfaces`, `getDiff`, `getNotes` and `getReader` are thunks: those controllers are
// constructed after `tiles` (main.ts's init order) and only called from a click or `renderView`.
// `deps` is typed structurally, never by importing a sibling controller.
import type { App, RenderFrame } from "../app";
import { requireElement } from "../dom";
import {
  buildTile,
  mountTileDeadSurface,
  renderTileDiff,
  renderTileGeometry,
  updateTile,
  type TileChromeContext,
  type TileRefs,
  type TileRenameHandlers,
} from "../render/tiles";
import { createTileBar, type TileBar } from "../render/tilestabs";
import { createLocationPanel } from "../render/locationpanel";
import { installDragReorder } from "../render/dragreorder";
import { createMenu, type MenuEntry } from "../render/menu";
import type { CardMenuRequest } from "../render/sessions";
import { captureFocusedControl, type FocusedControl } from "../render/focuskeep";
import { reconcileKeyedOrder, type KeyedReorderEntry } from "../render/keyedreorder";
import { mountSlotRoot } from "../render/slotmount";
import { bringIn, densityCount, dropEndedFromGrid, moveTile } from "../sessions/live";
import { hiddenEndedText } from "../sessions/hiddenended";
import { displayTitle, stateBadgeText } from "../sessions/card";
import { locationPanelModel } from "../sessions/locationpanel";
import { NO_GROUP_CHOICE, groupOf } from "../sessions/sections";
import { deriveTilesView, type TabGrid, type TilesView } from "../sessions/liveview";
import {
  ALL_TAB,
  inboxLabel,
  tabForBringing,
  tabKeyOf,
  tabMembers,
  UNGROUPED_TAB,
} from "../sessions/livetabs";
import { readJson, safeSessionStorage, writeJson } from "../storage";
import {
  getSurfaceState,
  surfaceBodyKind,
  type SurfaceKind,
  type SurfaceSwitchState,
} from "../terminal/surfaceswitch";
import {
  clearSurfaceSegmentSelection,
  updateSurfaceSegment,
  type SurfaceTerminalsView,
} from "../render/surfaceseg";
import type { TerminalSurface } from "../terminal/pane";
import type { ShellActivityIndicator } from "../terminal/shellactivity";
import { collectDeadSurfaceRefs, type DeadSurfaceRefs } from "../render/dead";
import type { Session } from "../protocol/session";
import type { PaneState, SessionAction } from "../sessions/card";
import { hideEndedEntry, revealEnded } from "./hideended";

const TAB_KEY = "muster.tiles-tab";

export interface TilesDeps {
  actions: {
    dispatch(action: SessionAction, id: number): void;
    ensurePaneFetch(id: number): void;
    paneState(id: number): PaneState;
  };
  getSurfaces(): {
    state(): SurfaceSwitchState;
    get(id: number, kind: SurfaceKind): TerminalSurface | undefined;
    select(id: number, kind: SurfaceKind, findDeadRefs: () => DeadSurfaceRefs | null): void;
    activityFor(id: number): ShellActivityIndicator;
    terminalsViewFor(id: number): SurfaceTerminalsView;
  };
  getTerminalsPanel(): {
    open(id: number, opener: HTMLElement, findDeadRefs: () => DeadSurfaceRefs | null): void;
  };
  renameHandlers: TileRenameHandlers;
  railMenu: { open(request: CardMenuRequest): void };
  getReader(): { rootFor(id: number): HTMLElement | null };
  groups: {
    moveSessions(ids: readonly number[], groupId: number | null): void;
    openMoveMenu(opener: HTMLElement, session: Session): void;
    promptNewGroup(): void;
  };
  effort: { dismiss(id: number): void };
  getDiff(): {
    chipFor(id: number): { text: string; title: string; open: boolean } | null;
    toggle(id: number): void;
    viewerRoot(id: number): HTMLElement | null;
    mounted(id: number): void;
  };
  getNotes(): { toggleFromTile(id: number): void };
}

export interface TilesHandle {
  bringOnScreen(id: number): void;
  liveIds(): readonly number[];
  activeId(): number | null;
  noteGlyph(id: number): HTMLElement | null;
  deadSurfaceRefsFor(id: number): DeadSurfaceRefs | null;
  /** Render phase 10 in Tiles. */
  renderView(frame: RenderFrame): void;
}

const NO_VIEW: TilesView = {
  tabs: [],
  chosen: ALL_TAB,
  chosenReset: false,
  grid: { ids: [], limit: 0 },
  displayed: [],
  active: null,
  maximised: null,
  chips: [],
  hidden: 0,
  hiddenElsewhere: 0,
  store: null,
  emptyNote: null,
  inbox: [],
  gridEmpty: false,
};

function parseTab(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function initTiles(app: App, deps: TilesDeps): TilesHandle {
  const viewEl = requireElement<HTMLElement>("#view-tiles");
  const tilesEmptyEl = requireElement<HTMLElement>("#tiles-empty");
  const tilesGridEl = requireElement<HTMLElement>("#tiles-grid");
  const inboxButton = requireElement<HTMLButtonElement>("#tile-inbox");
  const actionsButton = requireElement<HTMLButtonElement>("#tile-actions");
  const deadSurfaceTemplate = requireElement<HTMLTemplateElement>("#dead-surface-template");
  const tileTemplate = requireElement<HTMLTemplateElement>("#tile-template");
  const storage = safeSessionStorage();
  const menu = createMenu();
  const locationPanel = createLocationPanel();

  const grids = new Map<string, TabGrid>();
  const tileElements = new Map<number, TileRefs>();
  const detachLocation = new Map<number, () => void>();
  let chosen = readJson(storage, TAB_KEY, parseTab, ALL_TAB);
  let active: number | null = null;
  let maximised: number | null = null;
  let snapshotSeen = false;
  let current: TilesView = NO_VIEW;
  let pendingTileFocus: FocusedControl | null = null;
  let lastView = app.state.view;

  const connected = (): boolean => app.state.connection === "connected";
  const limit = (): number => densityCount(app.state.density);

  function deadSurfaceRefsFor(id: number): DeadSurfaceRefs | null {
    const el = tileElements.get(id)?.bodySlot.querySelector<HTMLElement>(".dead-surface") ?? null;
    return el ? collectDeadSurfaceRefs(el) : null;
  }

  function derive(sessions: readonly Session[]): void {
    current = deriveTilesView({
      sessions,
      groups: app.state.groups,
      hideEnded: app.state.hideEnded,
      limit: limit(),
      chosen,
      snapshotSeen,
      grids,
      active,
      maximised,
    });
    if (current.chosenReset) setChosen(current.chosen);
    if (current.store) grids.set(current.chosen, current.store);
    else grids.delete(current.chosen);
    active = current.active;
    maximised = current.maximised;
  }

  function setChosen(key: string): void {
    chosen = key;
    writeJson(storage, TAB_KEY, key);
  }

  function endStay(key: string): void {
    const held = grids.get(key);
    if (!held) return;
    const members = tabMembers(key, app.store.values(), app.state.groups);
    grids.set(key, { ...held, ids: dropEndedFromGrid(held.ids, members) });
  }

  function endAllStays(): void {
    for (const key of grids.keys()) endStay(key);
    maximised = null;
  }

  function changeTab(key: string): void {
    if (key === current.chosen) return;
    endStay(current.chosen);
    maximised = null;
    setChosen(key);
  }

  app.on("snapshot", () => {
    snapshotSeen = true;
  });

  app.on("prefs", (prefs) => {
    if (prefs.view !== lastView) {
      if (lastView === "tiles") endAllStays();
      lastView = prefs.view;
    }
  });

  app.onRender((frame) => {
    if (app.state.view === "tiles") derive(frame.sessions);
    else leaveView();
  });

  function leaveView(): void {
    if (current === NO_VIEW) return;
    current = NO_VIEW;
    bar.renderRow({ chips: [], reveal: null, connected: connected() });
  }

  function bringOnScreen(id: number): void {
    const session = app.store.get(id);
    if (app.state.view !== "tiles" || !session?.alive) return;
    derive(app.store.values());
    changeTab(tabForBringing(current.chosen, session, app.state.groups));
    derive(app.store.values());
    grids.set(current.chosen, {
      ids: bringIn(current.grid.ids, id, limit(), active),
      limit: limit(),
    });
    active = id;
    maximised = null;
    app.render();
  }

  function activate(id: number): void {
    if (active === id) return;
    active = id;
    app.render();
  }

  function toggleMaximise(id: number): void {
    maximised = maximised === id ? null : id;
    app.render();
  }

  function dropOnTab(id: number, key: string): void {
    const session = app.store.get(id);
    if (!connected() || !session || key === tabKeyOf(session, app.state.groups)) return;
    deps.groups.moveSessions([id], key === UNGROUPED_TAB ? null : Number(key));
  }

  function reorder(draggedId: number, targetId: number, focused: FocusedControl | null): void {
    const held = grids.get(current.chosen);
    if (!held) return;
    grids.set(current.chosen, { ...held, ids: moveTile(held.ids, draggedId, targetId) });
    pendingTileFocus = focused;
    app.render();
  }

  installDragReorder(viewEl, {
    itemSelector: "article.tile",
    handleSelector: ".thead",
    onMove: reorder,
    dropZoneSelector: "[data-tab-drop]",
    zoneKeyAttribute: "tabDrop",
    onDropZone: (draggedId, key) => dropOnTab(draggedId, key),
  });

  function tileIdOf(target: EventTarget | null): number | null {
    const tile = target instanceof Element ? target.closest<HTMLElement>("article.tile") : null;
    const raw = tile?.dataset["sessionId"];
    return raw === undefined ? null : Number(raw);
  }

  for (const type of ["pointerdown", "focusin"] as const) {
    tilesGridEl.addEventListener(
      type,
      (event) => {
        const id = tileIdOf(event.target);
        if (id !== null) activate(id);
      },
      true,
    );
  }

  const bar: TileBar = createTileBar(
    {
      tablist: requireElement<HTMLElement>("#tile-tabs"),
      addButton: requireElement<HTMLButtonElement>("#tile-new-group"),
      inboxButton,
      actionsButton,
      row: requireElement<HTMLElement>("#tiles-row"),
      empty: requireElement<HTMLElement>("#tiles-tab-empty"),
    },
    {
      onChooseTab(key) {
        changeTab(key);
        app.render();
      },
      onChip(id, opener, ended) {
        if (ended) deps.railMenu.open({ id, opener });
        else bringOnScreen(id);
      },
      onReveal: revealEnded,
    },
  );

  requireElement<HTMLButtonElement>("#tile-new-group").addEventListener("click", () => {
    if (connected()) deps.groups.promptNewGroup();
  });

  inboxButton.addEventListener("click", () => {
    if (current.inbox.length === 0) return;
    const entries: MenuEntry[] = current.inbox.map((session) => ({
      kind: "item",
      label: displayTitle(session),
      hint: stateBadgeText(session.state),
      onSelect: () => bringOnScreen(session.id),
    }));
    menu.open(inboxButton, entries, { label: "Needs you" });
  });

  actionsButton.addEventListener("click", () => {
    menu.open(
      actionsButton,
      [hideEndedEntry(app.state.hideEnded, current.hiddenElsewhere, connected())],
      {
        label: "Tiles actions",
      },
    );
  });
  app.on("status", () => menu.close());

  function teardownTile(id: number): void {
    const refs = tileElements.get(id);
    if (!refs) return;
    refs.rename.cancel();
    refs.rename.dispose();
    detachLocation.get(id)?.();
    detachLocation.delete(id);
    refs.root.remove();
    tileElements.delete(id);
  }

  function cancelTileRenames(): void {
    for (const refs of tileElements.values()) refs.rename.cancel();
  }
  app.on("cancelRenames", cancelTileRenames);
  app.on("status", cancelTileRenames);
  app.on("sessionRemoved", teardownTile);

  function selectModel(id: number): void {
    if (app.store.get(id)?.effortWarning) deps.effort.dismiss(id);
  }

  function newTile(session: Session, ctx: TileChromeContext): TileRefs {
    const id = session.id;
    const refs = buildTile(session, ctx, tileTemplate, {
      rename: deps.renameHandlers,
      onSurfaceSelect: (sid, kind) =>
        deps.getSurfaces().select(sid, kind, () => deadSurfaceRefsFor(sid)),
      onOpenTerminals: (sid, opener) =>
        deps.getTerminalsPanel().open(sid, opener, () => deadSurfaceRefsFor(sid)),
      onNote: (sid) => deps.getNotes().toggleFromTile(sid),
      onModel: selectModel,
      onGroup: (sid, opener) => {
        const target = app.store.get(sid);
        if (target) deps.groups.openMoveMenu(opener, target);
      },
      onMaximise: toggleMaximise,
      onMenu: (sid, opener) => deps.railMenu.open({ id: sid, opener }),
      onDiff: (sid) => deps.getDiff().toggle(sid),
    });
    detachLocation.set(
      id,
      locationPanel.attach(refs.locationEl, () => {
        const target = app.store.get(id);
        return target ? locationPanelModel(target) : null;
      }),
    );
    tileElements.set(id, refs);
    tilesGridEl.append(refs.root);
    return refs;
  }

  function renderReaderBody(refs: TileRefs, session: Session): void {
    mountSlotRoot(refs.bodySlot, deps.getReader().rootFor(session.id));
    renderTileGeometry(refs, session.alive, null);
  }

  function renderSurfaceBody(refs: TileRefs, session: Session, selected: SurfaceKind): void {
    const surface = deps.getSurfaces().get(session.id, selected);
    if (surface) {
      mountSlotRoot(refs.bodySlot, surface.root);
      surface.refit();
    }
    renderTileGeometry(refs, session.alive, surface?.geometry ?? null);
  }

  function renderDeadBody(refs: TileRefs, session: Session, frame: RenderFrame): void {
    deps.actions.ensurePaneFetch(session.id);
    mountTileDeadSurface(
      refs.bodySlot,
      session,
      deps.actions.paneState(session.id),
      frame.now,
      deadSurfaceTemplate,
      { connected: frame.connected, onAction: deps.actions.dispatch },
    );
    renderTileGeometry(refs, false, null);
  }

  function renderViewerBody(refs: TileRefs, session: Session, viewerRoot: HTMLElement): void {
    const fresh = viewerRoot.parentElement !== refs.bodySlot;
    mountSlotRoot(refs.bodySlot, viewerRoot);
    if (fresh) deps.getDiff().mounted(session.id);
    clearSurfaceSegmentSelection(refs.surfaceSegment);
    renderTileGeometry(refs, session.alive, null);
  }

  function renderBody(
    refs: TileRefs,
    session: Session,
    selected: SurfaceKind,
    frame: RenderFrame,
  ): void {
    const viewerRoot = deps.getDiff().viewerRoot(session.id);
    const kind = surfaceBodyKind(selected, session.alive);
    if (viewerRoot) renderViewerBody(refs, session, viewerRoot);
    else if (kind === "docs") renderReaderBody(refs, session);
    else if (kind === "dead") renderDeadBody(refs, session, frame);
    else renderSurfaceBody(refs, session, selected);
  }

  function renderTile(session: Session, frame: RenderFrame, entries: KeyedReorderEntry[]): void {
    const ctx: TileChromeContext = {
      now: frame.now,
      connected: frame.connected,
      groupLabel: groupOf(session, app.state.groups)?.name ?? NO_GROUP_CHOICE,
      maximised: current.maximised === session.id,
      active: current.active === session.id,
    };
    const existing = tileElements.get(session.id);
    const refs = existing ?? newTile(session, ctx);
    if (existing) updateTile(refs, session, ctx);
    entries.push({ id: session.id, root: refs.root });
    const surfaceState = getSurfaceState(deps.getSurfaces().state(), session.id);
    renderBody(refs, session, surfaceState.selected, frame);
    renderTileDiff(refs, deps.getDiff().chipFor(session.id));
    updateSurfaceSegment(
      refs.surfaceSegment,
      surfaceState,
      frame.connected,
      deps.getSurfaces().activityFor(session.id),
      deps.getSurfaces().terminalsViewFor(session.id),
    );
  }

  function reconcileGrid(frame: RenderFrame): void {
    const shown = new Set(current.displayed);
    for (const id of [...tileElements.keys()]) if (!shown.has(id)) teardownTile(id);
    const focused = pendingTileFocus ?? captureFocusedControl(tilesGridEl);
    pendingTileFocus = null;
    const entries: KeyedReorderEntry[] = [];
    for (const id of current.displayed) {
      const session = frame.sessions.find((s) => s.id === id);
      if (session) renderTile(session, frame, entries);
    }
    reconcileKeyedOrder(tilesGridEl, entries, focused);
  }

  function renderBar(frame: RenderFrame): void {
    bar.renderTabs({
      tabs: current.tabs,
      chosen: current.chosen,
      inboxText: inboxLabel(current.inbox.length),
      connected: frame.connected,
    });
    const reveal = current.hidden > 0 ? hiddenEndedText(current.hidden) : null;
    bar.renderRow({
      chips: current.chips.map((session) => ({ session, ended: !session.alive })),
      reveal,
      connected: frame.connected,
    });
  }

  function renderView(frame: RenderFrame): void {
    const hasSessions = frame.sessions.length > 0;
    tilesEmptyEl.hidden = hasSessions;
    if (!hasSessions) {
      tilesGridEl.hidden = true;
      for (const id of [...tileElements.keys()]) teardownTile(id);
    } else {
      tilesGridEl.hidden = current.displayed.length === 0;
      tilesGridEl.dataset["density"] = app.state.density;
      tilesGridEl.dataset["count"] = String(current.displayed.length);
      reconcileGrid(frame);
    }
    renderBar(frame);
    bar.renderEmpty(current.emptyNote);
    locationPanel.refresh();
  }

  return {
    bringOnScreen,
    liveIds: () => current.displayed,
    activeId: () => active,
    noteGlyph: (id) => tileElements.get(id)?.noteGlyph ?? null,
    deadSurfaceRefsFor,
    renderView,
  };
}
