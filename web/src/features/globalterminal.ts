import type { App } from "../app";
import { ensureGlobalShell } from "../api/globalshell";
import { networkError } from "../api/http";
import { requireElement } from "../dom";
import type { PaneOptions, TerminalSurface } from "../terminal/pane";

export type GlobalPane = Pick<
  TerminalSurface,
  "root" | "overlay" | "isOpen" | "refit" | "focus" | "reattach" | "showOverlay" | "showNotice"
>;

export interface GlobalTerminalDeps {
  surfaces: { globalSurface(options: PaneOptions): GlobalPane };
}

export function initGlobalTerminal(app: App, deps: GlobalTerminalDeps): void {
  const slot = requireElement<HTMLElement>("#global-terminal-slot");
  let pane: GlobalPane | null = null;
  let attached = false;
  let wasShown = false;
  let pendingFocus = false;
  let requestId = 0;

  function showFailure(target: GlobalPane, code: string, message: string): void {
    if (code === networkError.code) target.showOverlay("disconnected");
    else target.showNotice(message);
  }

  function start(target: GlobalPane): void {
    const mine = ++requestId;
    void ensureGlobalShell().then((result) => {
      if (mine !== requestId) return;
      if (result.ok) {
        attached = true;
        target.reattach();
        return;
      }
      attached = false;
      showFailure(target, result.error.code, result.error.message);
    });
  }

  function enter(): void {
    pendingFocus = true;
    if (pane === null) {
      pane = deps.surfaces.globalSurface({
        onEndedClick: () => {
          pendingFocus = true;
          if (pane) start(pane);
        },
      });
      slot.append(pane.root);
    }
    if (attached && pane.overlay === null) return;
    start(pane);
  }

  app.on("snapshot", () => {
    if (pane && app.state.terminalShown && pane.overlay === "disconnected") start(pane);
  });

  app.onRender(() => {
    const shown = app.state.terminalShown;
    if (shown && !wasShown) enter();
    wasShown = shown;
    if (!shown || pane === null) return;
    pane.refit();
    if (pendingFocus && pane.isOpen) {
      pane.focus();
      pendingFocus = false;
    }
  });
}
