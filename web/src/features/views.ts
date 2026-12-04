import type { App, RenderFrame } from "../app";
import { sendPrefsPatch } from "../api/prefs";
import { requireElement } from "../dom";
import { renderViewSwitcher } from "../render/masthead";
import { chooseTerminal, chooseView, shownView, toggleView, type ViewChange } from "./viewstate";

export interface ViewsHandle {
  /** design-system §4.1: ⌘\ toggles the view. */
  toggle(): void;
}

/** The one thing `focus`/`tiles` need to be dispatched to by view — a small structural
 * interface rather than importing `FocusHandle`/`TilesHandle` (kb:adr/process-composition-roots-registration-only). */
export interface ViewRenderer {
  renderView(frame: RenderFrame): void;
}

export interface ViewsDeps {
  focus: ViewRenderer;
  tiles: ViewRenderer;
}

export function initViews(app: App, deps: ViewsDeps): ViewsHandle {
  const viewFocusBtn = requireElement<HTMLButtonElement>("#view-focus-btn");
  const viewTilesBtn = requireElement<HTMLButtonElement>("#view-tiles-btn");
  const viewTerminalBtn = requireElement<HTMLButtonElement>("#view-terminal-btn");
  const viewFocusEl = requireElement<HTMLElement>("#view-focus");
  const viewTilesEl = requireElement<HTMLElement>("#view-tiles");
  const viewTerminalEl = requireElement<HTMLElement>("#view-terminal");

  let lastView = app.state.view;

  function apply(change: ViewChange): void {
    app.state.terminalShown = change.terminal;
    if (change.patch !== null) sendPrefsPatch({ view: change.patch });
    app.render();
  }

  app.on("prefs", (prefs) => {
    if (prefs.view !== lastView) {
      // A view switch hides the other view's whole subtree rather than reconciling it, so
      // an open rename editor's blur would otherwise commit — cancel both surfaces before
      // the switch.
      app.emit("cancelRenames");
    }
    lastView = prefs.view;
    app.state.view = prefs.view;
    app.state.density = prefs.density;
  });

  // Live-browser-verified gap: a `mousedown` fires (and its
  // default action blurs any open rename editor) before the paired `click` listener
  // below runs, so cancelling there is too late. A same-view press must NOT cancel — the
  // ordinary mousedown-default blur should reach the field's own `onBlur` and commit
  // (kb:adr/views-active-segment-click-commits-rename).
  const segments: Array<[HTMLButtonElement, "focus" | "tiles" | "terminal"]> = [
    [viewFocusBtn, "focus"],
    [viewTilesBtn, "tiles"],
    [viewTerminalBtn, "terminal"],
  ];
  for (const [button, choice] of segments) {
    button.addEventListener("mousedown", (e) => {
      if (e.button === 0 && shownView(app.state.view, app.state.terminalShown) !== choice) {
        app.emit("cancelRenames");
      }
    });
    button.addEventListener("click", () => {
      if (shownView(app.state.view, app.state.terminalShown) === choice) return;
      apply(choice === "terminal" ? chooseTerminal() : chooseView(app.state.view, choice));
    });
  }
  // Render phase 10 (main.ts's numbered render-phase order): the switcher
  // and the two view containers' `hidden`, then — inherently split across two
  // other controllers by shared state, so registered here rather than inside either
  // one's own init — Focus's or Tiles' own content render for whichever view is current.
  app.onRender((frame) => {
    const shown = shownView(app.state.view, app.state.terminalShown);
    renderViewSwitcher(
      { focusButton: viewFocusBtn, tilesButton: viewTilesBtn, terminalButton: viewTerminalBtn },
      shown,
    );
    viewFocusEl.hidden = shown !== "focus";
    viewTilesEl.hidden = shown !== "tiles";
    viewTerminalEl.hidden = shown !== "terminal";
    if (app.state.view === "focus") deps.focus.renderView(frame);
    else deps.tiles.renderView(frame);
  });

  return {
    toggle() {
      apply(toggleView(app.state.view, app.state.terminalShown));
    },
  };
}
