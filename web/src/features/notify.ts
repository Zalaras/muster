import type { App, RenderFrame } from "../app";
import { postNotifyTest, putPresence } from "../api/notify";
import { lowestShownBottom, requireElement } from "../dom";
import type { NotifyMessage, NotifyTestResponse, PermissionReport } from "../protocol/notify";
import type { Session } from "../protocol/session";
import { buildNoticeCard } from "../render/notifycards";
import { reconcileKeyedOrder } from "../render/keyedreorder";
import { displayTitle } from "../sessions/card";
import { composeNotice, stripeToken } from "./notifycopy";
import { createCardStack, titleWithCount } from "./notifycards";
import { createPresenceReporter, newTabId, type PresenceValues } from "./notifypresence";
import { initNotifySettings } from "./notifysettings";

export interface NotifyDeps {
  focus: { bringForward(session: Session): void };
}

export interface NotifyHandle {
  readonly tabId: string;
  permission(): PermissionReport;
  browserName(): string | null;
  allow(): Promise<void>;
  sendTest(): Promise<NotifyTestResponse | null>;
}

function readPermission(): PermissionReport {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

function isTabVisible(): boolean {
  return document.visibilityState === "visible";
}

function isModalOpen(): boolean {
  return document.querySelector("dialog:modal") !== null;
}

function playChime(): void {
  try {
    const ctx = new window.AudioContext();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    gain.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    osc.connect(gain);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    osc.addEventListener("ended", () => void ctx.close());
  } catch {}
}

const STACK_ANCHORS = ["#banner", "#action-error", "#mainhead", "#effort-strip", "#tile-bar"];
const STACK_TOP_FLOOR = 52;
const STACK_GAP = 8;

export function notifyStackTop(lowestBottom: number): string {
  return `${Math.round(Math.max(STACK_TOP_FLOOR, lowestBottom + STACK_GAP))}px`;
}

export function initNotify(app: App, deps: NotifyDeps): NotifyHandle {
  const stackEl = requireElement<HTMLElement>("#notify-stack");
  const tabId = newTabId();
  const stack = createCardStack();
  const cardNodes = new Map<string, HTMLElement>();
  const anchors = STACK_ANCHORS.map((selector) => requireElement<HTMLElement>(selector));
  let stackTop = "";
  let browser: string | null = null;

  const reporter = createPresenceReporter((values) => {
    void putPresence({ tab: tabId, ...values }).then((result) => {
      if (result.ok) browser = result.value.browser;
    });
  });

  function presence(): PresenceValues {
    return { visible: isTabVisible(), focused: document.hasFocus(), permission: readPermission() };
  }

  function bringSessionForward(sessionId: number | null): void {
    if (sessionId === null) return;
    const session = app.store.get(sessionId);
    if (session) deps.focus.bringForward(session);
  }

  function dismiss(id: string): void {
    stack.dismiss(id);
    refresh();
  }

  function openCard(id: string): void {
    const card = stack.cards().find((c) => c.id === id);
    if (card) bringSessionForward(card.sessionId);
    dismiss(id);
  }

  function placeStack(): void {
    const next = notifyStackTop(lowestShownBottom(anchors, 0));
    if (next === stackTop) return;
    stackTop = next;
    stackEl.style.setProperty("--notify-top", next);
  }

  function renderStack(): void {
    const cards = stack.cards();
    const live = new Set(cards.map((c) => c.id));
    for (const [id, node] of cardNodes) {
      if (live.has(id)) continue;
      node.remove();
      cardNodes.delete(id);
    }
    const entries = cards.map((card) => {
      let root = cardNodes.get(card.id);
      if (!root) {
        root = buildNoticeCard(
          { ...card, stripe: stripeToken(card.event) },
          { onOpen: openCard, onDismiss: dismiss },
        );
        cardNodes.set(card.id, root);
      }
      return { id: card.id, root };
    });
    reconcileKeyedOrder(stackEl, entries, null);
  }

  function renderTitle(): void {
    const next = titleWithCount(document.title, stack.waitingCount(), !isTabVisible());
    if (document.title !== next) document.title = next;
  }

  function refresh(): void {
    if (app.state.connection === "connected") reporter.check(presence());
    const tick = stack.tick(isTabVisible(), Date.now(), isModalOpen());
    if (tick.chime) playChime();
    placeStack();
    renderStack();
    renderTitle();
  }

  function showBrowserNotification(title: string, body: string, msg: NotifyMessage): void {
    try {
      const shown = new Notification(title, { body, silent: !msg.sound });
      shown.onclick = () => {
        window.focus();
        shown.close();
        bringSessionForward(msg.sessionId);
      };
    } catch {}
  }

  function receive(msg: NotifyMessage): void {
    const session = msg.sessionId === null ? undefined : app.store.get(msg.sessionId);
    const copy = composeNotice(msg, session ? displayTitle(session) : null, new Date());
    if (!copy) return;
    if (msg.channel === "browser") {
      showBrowserNotification(copy.title, copy.body, msg);
      return;
    }
    stack.add({
      id: msg.id,
      event: msg.event,
      title: copy.title,
      body: copy.body,
      sessionId: msg.sessionId,
      sound: msg.sound,
    });
    refresh();
  }

  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener("blur", refresh);
  window.addEventListener("resize", placeStack);
  app.on("helloArrived", () => reporter.check(presence(), true));
  app.on("notify", receive);
  app.onRender((_frame: RenderFrame) => refresh());

  const handle: NotifyHandle = {
    tabId,
    permission: readPermission,
    browserName: () => browser,
    async allow() {
      if (typeof Notification === "undefined") return;
      try {
        await Notification.requestPermission();
      } catch {}
      refresh();
    },
    async sendTest() {
      const result = await postNotifyTest(tabId);
      return result.ok ? result.value : null;
    },
  };
  initNotifySettings(app, { notify: handle });
  return handle;
}
