import type { App } from "../app";
import type { ApiResult } from "../api/http";
import { wireConfirmDialog } from "../confirm/dialog";
import type { BatchResult } from "../protocol/batch";
import { restartSessions } from "../api/sessions";
import { requireElement } from "../dom";
import type { Session } from "../protocol/session";
import { createPopover } from "../render/popover";
import { type RestartDialogElements, renderRestartDialog } from "../render/restartdialog";
import { type RestartPanelElements, renderRestartPanel } from "../render/restartpanel";
import { safeSessionStorage, type StorageLike } from "../storage";
import {
  buildPanelModel,
  deriveRestartNotice,
  type RestartNotice,
  readIgnoredInstalled,
  writeIgnoredInstalled,
} from "./restartnotice";
import { buildDialogModel, buildRestartPlan } from "./restartplan";

export interface RestartDeps {
  actions: { runBatch(ids: readonly number[], request: Promise<ApiResult<BatchResult>>): void };
}

export interface RestartHandle {
  noticeLabel(sessions: readonly Session[]): string | null;
  togglePanel(): void;
}

function lookupPanel(): RestartPanelElements {
  return {
    panel: requireElement<HTMLElement>("#restart-panel"),
    head: requireElement<HTMLElement>("#restart-panel-head"),
    behind: requireElement<HTMLElement>("#restart-panel-behind"),
    intro: requireElement<HTMLElement>("#restart-panel-intro"),
    counts: requireElement<HTMLElement>("#restart-counts"),
    countNow: requireElement<HTMLElement>("#restart-count-now"),
    countNowValue: requireElement<HTMLElement>("#restart-count-now-value"),
    countWhenFree: requireElement<HTMLElement>("#restart-count-free"),
    countWhenFreeValue: requireElement<HTMLElement>("#restart-count-free-value"),
    queued: requireElement<HTMLElement>("#restart-panel-queued"),
    queuedHeading: requireElement<HTMLElement>("#restart-queued-heading"),
    queuedList: requireElement<HTMLElement>("#restart-queued-list"),
  };
}

function lookupDialog(): RestartDialogElements {
  return {
    dialog: requireElement<HTMLDialogElement>("#restart-dialog"),
    title: requireElement<HTMLElement>("#restart-dialog-title"),
    intro: requireElement<HTMLElement>("#restart-dialog-intro"),
    list: requireElement<HTMLElement>("#restart-dialog-list"),
    note: requireElement<HTMLElement>("#restart-dialog-note"),
    confirmBtn: requireElement<HTMLButtonElement>("#restart-confirm-button"),
    cancelBtn: requireElement<HTMLButtonElement>("#restart-cancel-button"),
  };
}

export function initRestart(
  app: App,
  deps: RestartDeps,
  storage: StorageLike = safeSessionStorage(),
): RestartHandle {
  const readoutEl = requireElement<HTMLElement>("#claude-version");
  const panelEls = lookupPanel();
  const dialogEls = lookupDialog();
  const ignoreBtn = requireElement<HTMLButtonElement>("#restart-ignore-button");
  const restartBtn = requireElement<HTMLButtonElement>("#restart-open-button");
  const settingsBtn = requireElement<HTMLButtonElement>("#settings-button");

  let installed: string | null = null;
  let ignoredInstalled = readIgnoredInstalled(storage);
  let placedFor = "";
  const popover = createPopover();
  const showDialog = wireConfirmDialog<readonly number[]>(dialogEls, confirm);

  function noticeFor(sessions: readonly Session[]): RestartNotice | null {
    const ignored = installed !== null && ignoredInstalled === installed;
    return deriveRestartNotice(sessions, installed, ignored);
  }

  function noticeButton(): HTMLElement | null {
    return readoutEl.querySelector<HTMLElement>("button");
  }

  function showPanel(notice: RestartNotice): void {
    const model = buildPanelModel(notice);
    renderRestartPanel(panelEls, model);
    const signature = JSON.stringify(model);
    if (signature === placedFor) return;
    placedFor = signature;
    popover.reposition();
  }

  function openPanel(): void {
    const opener = noticeButton();
    const notice = noticeFor(app.store.values());
    if (opener === null || notice === null || app.state.connection !== "connected") return;
    placedFor = "";
    showPanel(notice);
    panelEls.panel.hidden = false;
    popover.open(opener, panelEls.panel, {
      alignRight: true,
      haspopup: "dialog",
      closeOnTab: true,
      onViewportChange: "reposition",
      keepOnInnerScroll: true,
      initialFocus: () => (panelEls.behind.hidden ? null : restartBtn),
      onClose: () => {
        panelEls.panel.hidden = true;
      },
    });
  }

  function openDialog(): void {
    const plan = buildRestartPlan(app.store.values());
    if (plan === null || installed === null) return;
    renderRestartDialog(dialogEls, buildDialogModel(plan, installed));
    showDialog(plan.ids);
  }

  function confirm(ids: readonly number[]): void {
    if (ids.length === 0) return;
    deps.actions.runBatch(ids, restartSessions(ids));
  }

  function ignore(): void {
    if (installed === null) return;
    ignoredInstalled = installed;
    writeIgnoredInstalled(storage, installed);
    popover.close();
    app.render();
    (noticeButton() ?? settingsBtn).focus();
  }

  ignoreBtn.addEventListener("click", ignore);
  restartBtn.addEventListener("click", () => {
    popover.close();
    openDialog();
  });
  dialogEls.dialog.addEventListener("close", () => noticeButton()?.focus());

  app.on("claudeCode", (info) => {
    installed = info.installed;
  });
  app.on("status", () => popover.close());

  app.onRender((frame) => {
    if (!popover.isOpen()) return;
    const notice = noticeFor(frame.sessions);
    if (notice === null || !frame.connected) popover.close();
    else showPanel(notice);
  });

  return {
    noticeLabel: (sessions) => noticeFor(sessions)?.label ?? null,
    togglePanel() {
      if (popover.isOpen()) popover.close(true);
      else openPanel();
    },
  };
}
