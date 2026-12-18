import { type DiffScope, type DiffSummary, fetchDiffSummary } from "../api/diff";
import type { App, RenderFrame } from "../app";
import { requireElement } from "../dom";
import { setText } from "../dom";
import type { DiffView } from "../render/diffbody";
import { visibleIds } from "../sessions/live";
import { readJson, removeItem, safeLocalStorage, writeJson } from "../storage";
import { diffButtonText, diffButtonTitle } from "./diffbutton";
import { createViewer, type Viewer } from "./diffviewer";

const POLL_MS = 5000;
const VIEW_KEY = "muster.diffView";
const scopeKey = (id: number): string => `muster.diffScope.${id}`;

export interface DiffDeps {
  surfaces: { focusSelected(id: number): void };
  onScreen(): readonly number[];
}

export interface DiffChip {
  text: string;
  title: string;
  open: boolean;
}

export interface DiffHandle {
  chipFor(id: number): DiffChip | null;
  toggle(id: number): void;
  viewerRoot(id: number): HTMLElement | null;
  mounted(id: number): void;
  close(id: number): void;
}

function parseView(value: unknown): DiffView | null {
  return value === "unified" || value === "split" || value === "review" ? value : null;
}

function parseScope(value: unknown): DiffScope | null {
  return value === "uncommitted" || value === "branch" ? value : null;
}

function dismissOpenPopover(): boolean {
  const panel = document.querySelector<HTMLElement>("body > .menu");
  if (!panel) return false;
  panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  return true;
}

export function initDiff(app: App, deps: DiffDeps): DiffHandle {
  const button = requireElement<HTMLButtonElement>("#diff-button");
  const storage = safeLocalStorage();
  const summaries = new Map<number, DiffSummary>();
  const viewers = new Map<number, Viewer>();
  const inFlight = new Set<number>();
  let lastKey = "";

  function remembered(): DiffView {
    return readJson(storage, VIEW_KEY, parseView, "unified");
  }

  function viewerFor(id: number): Viewer {
    const existing = viewers.get(id);
    if (existing) return existing;
    const viewer = createViewer({
      id,
      initialView: remembered(),
      initialScope: readJson(storage, scopeKey(id), parseScope, null),
      rememberView: (view) => writeJson(storage, VIEW_KEY, view),
      rememberScope: (scope) => writeJson(storage, scopeKey(id), scope),
      reviewChanged: () => poll(id),
      close: () => close(id),
    });
    viewers.set(id, viewer);
    return viewer;
  }

  function polledIds(): readonly number[] {
    if (document.hidden) return [];
    return visibleIds(app.state.view, app.state.focusedId, deps.onScreen());
  }

  function poll(id: number): void {
    if (!polledIds().includes(id) || inFlight.has(id)) return;
    inFlight.add(id);
    void fetchDiffSummary(id).then((result) => {
      inFlight.delete(id);
      if (!result.ok) return;
      summaries.set(id, result.value);
      viewers.get(id)?.counts(result.value);
      app.render();
    });
  }

  function pollShown(): void {
    for (const id of polledIds()) poll(id);
  }

  function openViewerId(): number | null {
    if (app.state.view === "focus") {
      const id = app.state.focusedId;
      return id !== null && viewers.get(id)?.isOpen() ? id : null;
    }
    const open = deps.onScreen().filter((id) => viewers.get(id)?.isOpen());
    const active = document.activeElement;
    const holding = open.find((id) => viewers.get(id)?.root.contains(active));
    return holding ?? open[0] ?? null;
  }

  function isChip(el: Element | null): boolean {
    return el instanceof HTMLElement && el.classList.contains("diffbtn");
  }

  function close(id: number, restoreFocus = true): void {
    const viewer = viewers.get(id);
    if (!viewer?.isOpen()) return;
    const active = document.activeElement;
    const keepFocus =
      active === document.body ||
      viewer.root.contains(active) ||
      active === button ||
      isChip(active);
    viewer.hide();
    app.render();
    if (keepFocus && restoreFocus) deps.surfaces.focusSelected(id);
  }

  function open(id: number): void {
    const summary = summaries.get(id);
    if (!summary) return;
    const viewer = viewerFor(id);
    viewer.open(summary);
    app.render();
    viewer.focus();
  }

  function renderButton(frame: RenderFrame): void {
    const id = app.state.focusedId;
    const session = frame.sessions.find((s) => s.id === id);
    const summary = id !== null ? (summaries.get(id) ?? null) : null;
    const isOpen = id !== null && (viewers.get(id)?.isOpen() ?? false);
    const text = app.state.view === "focus" && session ? diffButtonText(summary, isOpen) : null;
    button.hidden = text === null;
    if (text === null || !summary) {
      setText(button, "");
      return;
    }
    setText(button, text);
    button.setAttribute("aria-pressed", String(isOpen));
    const title = diffButtonTitle(summary);
    if (button.title !== title) button.title = title;
  }

  app.onRender((frame) => {
    const key = `${app.state.view}:${app.state.focusedId}:${deps.onScreen().join(",")}`;
    if (key !== lastKey) {
      lastKey = key;
      pollShown();
    }
    renderButton(frame);
  });

  button.addEventListener("click", () => {
    const id = app.state.focusedId;
    if (id === null) return;
    if (viewers.get(id)?.isOpen()) close(id);
    else open(id);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const id = openViewerId();
    const viewer = id === null ? undefined : viewers.get(id);
    if (!viewer?.isOpen() || id === null) return;
    if (document.querySelector("dialog[open]")) return;
    event.preventDefault();
    if (dismissOpenPopover()) return;
    if (!viewer.escape()) close(id);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) pollShown();
  });
  setInterval(pollShown, POLL_MS);

  app.on("sessionRemoved", (id) => {
    viewers.delete(id);
    removeItem(storage, scopeKey(id));
    summaries.delete(id);
  });

  return {
    chipFor(id) {
      const summary = summaries.get(id);
      if (!summary) return null;
      const open = viewers.get(id)?.isOpen() ?? false;
      const text = diffButtonText(summary, open);
      return text === null ? null : { text, title: diffButtonTitle(summary), open };
    },
    toggle(id) {
      if (viewers.get(id)?.isOpen()) close(id, false);
      else open(id);
    },
    viewerRoot(id) {
      const viewer = viewers.get(id);
      return viewer?.isOpen() ? viewer.root : null;
    },
    mounted(id) {
      viewers.get(id)?.onMounted();
    },
    close,
  };
}
