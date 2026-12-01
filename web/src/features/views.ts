import type { App, RenderFrame } from "../app";
import { sendPrefsPatch } from "../api/prefs";
import { requireElement } from "../dom";
import { renderDensityControl, renderViewSwitcher } from "../render/masthead";
import type { Density } from "../protocol/prefs";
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
  const density2x2Btn = requireElement<HTMLButtonElement>("#density-2x2-btn");
  const density3x2Btn = requireElement<HTMLButtonElement>("#density-3x2-btn");
  const densityToolbarEl = requireElement<HTMLElement>("#density-toolbar");
  const viewFocusEl = requireElement<HTMLElement>("#view-focus");
  const viewTilesEl = requireElement<HTMLElement>("#view-tiles");
  const viewTerminalEl = requireElement<HTMLElement>("#view-terminal");

  let lastView = app.state.view;

  function apply(change: ViewChange): void {
    app.state.terminalShown = change.terminal;
    if (change.patch !== null) sendPrefsPatch({ view: change.patch });
    app.render();
  }

  function requestDensity(newDensity: Density): void {
    sendPrefsPatch({ density: newDensity });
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
  density2x2Btn.addEventListener("click", () => requestDensity("2x2"));
  density3x2Btn.addEventListener("click", () => requestDensity("3x2"));

  // Render phase 10 (main.ts's numbered render-phase order): the switcher/density
  // control and the two view containers' `hidden`, then — inherently split across two
  // other controllers by shared state, so registered here rather than inside either
  // one's own init — Focus's or Tiles' own content render for whichever view is current.
  app.onRender((frame) => {
    const shown = shownView(app.state.view, app.state.terminalShown);
    renderViewSwitcher(
      { focusButton: viewFocusBtn, tilesButton: viewTilesBtn, terminalButton: viewTerminalBtn },
      shown,
    );
    renderDensityControl(
      {
        container: densityToolbarEl,
        twoByTwoButton: density2x2Btn,
        threeByTwoButton: density3x2Btn,
      },
      shown,
      app.state.density,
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
