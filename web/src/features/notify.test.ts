// W2: the browser-channel delivery path of initNotify — one Notification per `notify`,
// `silent` is the inverse of `sound`, and a click focuses the window and brings a session
// forward only when the event names a session still in state (plan edge case 23). Driven
// through a real createApp() with stubbed globals; the DOM-building and HTTP modules are mocked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const anchorEls = new Map<string, FakeAnchor>();
const stackStyle = { setProperty: vi.fn() };
vi.mock("../dom", async (importActual) => ({
  ...(await importActual<typeof import("../dom")>()),
  requireElement: (selector: string) =>
    selector === "#notify-stack" ? { style: stackStyle } : anchorFor(selector),
}));
vi.mock("../api/notify", () => ({
  putPresence: vi.fn(() => Promise.resolve({ ok: true, value: { browser: "Chrome" } })),
  postNotifyTest: vi.fn(),
}));
vi.mock("../render/notifycards", () => ({ buildNoticeCard: vi.fn() }));
vi.mock("./notifysettings", () => ({ initNotifySettings: vi.fn() }));
vi.mock("../render/keyedreorder", () => ({ reconcileKeyedOrder: vi.fn() }));

import { createApp } from "../app";
import { buildNoticeCard } from "../render/notifycards";
import { reconcileKeyedOrder } from "../render/keyedreorder";
import { putPresence } from "../api/notify";
import type { NotifyMessage } from "../protocol/notify";
import { makeSession } from "../sessions/testfixtures";
import { initNotify } from "./notify";

interface FakeAnchor {
  shown: boolean;
  bottom: number;
  getClientRects(): unknown[];
  getBoundingClientRect(): { bottom: number };
}

function anchorFor(selector: string): FakeAnchor {
  let el = anchorEls.get(selector);
  if (!el) {
    const made: FakeAnchor = {
      shown: false,
      bottom: 0,
      getClientRects: () => (made.shown ? [{}] : []),
      getBoundingClientRect: () => ({ bottom: made.bottom }),
    };
    el = made;
    anchorEls.set(selector, made);
  }
  return el;
}

interface Shown {
  title: string;
  options: { body: string; silent: boolean };
  onclick: (() => void) | null;
  close: () => void;
}

let shown: Shown[];
let windowFocus: ReturnType<typeof vi.fn>;
let docListeners: Record<string, () => void>;
let modalOpen: boolean;
let nowMs: number;
let AudioCtx: ReturnType<typeof vi.fn>;

class FakeNotification {
  static permission = "granted";
  onclick: (() => void) | null = null;
  close = vi.fn();
  constructor(
    public title: string,
    public options: { body: string; silent: boolean },
  ) {
    shown.push(this);
  }
}

beforeEach(() => {
  shown = [];
  docListeners = {};
  modalOpen = false;
  nowMs = 1_000_000;
  vi.useFakeTimers();
  vi.setSystemTime(nowMs);
  anchorEls.clear();
  stackStyle.setProperty.mockClear();
  // biome-ignore lint/complexity/useArrowFunction: notify.ts calls this with `new`, and an arrow function is not constructible
  AudioCtx = vi.fn(function () {
    throw new Error("no audio");
  });
  windowFocus = vi.fn();
  FakeNotification.permission = "granted";
  vi.stubGlobal("Notification", FakeNotification);
  vi.stubGlobal("document", {
    visibilityState: "hidden",
    title: "Muster",
    hasFocus: () => false,
    querySelector: (sel: string) => (sel === "dialog:modal" && modalOpen ? {} : null),
    addEventListener: (type: string, fn: () => void) => {
      docListeners[type] = fn;
    },
  });
  vi.stubGlobal("window", {
    focus: windowFocus,
    addEventListener: vi.fn(),
    AudioContext: AudioCtx,
  });
  vi.mocked(putPresence).mockClear();
  vi.mocked(buildNoticeCard).mockReset();
  vi.mocked(buildNoticeCard).mockImplementation(
    () => ({ remove: vi.fn() }) as unknown as HTMLElement,
  );
  vi.mocked(reconcileKeyedOrder).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  const app = createApp();
  const bringForward = vi.fn();
  const handle = initNotify(app, { focus: { bringForward } });
  return { app, bringForward, handle };
}

function notify(patch: Partial<NotifyMessage>): NotifyMessage {
  return {
    type: "notify",
    id: "n1",
    event: "permission",
    channel: "browser",
    sound: true,
    sessionId: 1,
    error: null,
    usage: null,
    claudeCode: null,
    ...patch,
  };
}

describe("initNotify — browser channel (W2)", () => {
  it("constructs exactly one Notification per browser-channel notify", () => {
    const { app } = setup();
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify({}));
    expect(shown).toHaveLength(1);
    expect(shown[0]!.title).toBe("Waiting for permission");
  });

  it.each([
    [true, false],
    [false, true],
  ])("sound %s gives silent %s", (sound, silent) => {
    const { app } = setup();
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify({ sound }));
    expect(shown[0]!.options.silent).toBe(silent);
  });

  it("an in-page notify constructs no Notification", () => {
    const { app } = setup();
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify({ channel: "inpage" }));
    expect(shown).toHaveLength(0);
  });

  it("a click focuses the window, closes the notification and brings a present session forward", () => {
    const { app, bringForward } = setup();
    const session = makeSession({ id: 1 });
    app.store.upsert(session);
    app.emit("notify", notify({}));
    shown[0]!.onclick!();
    expect(windowFocus).toHaveBeenCalledTimes(1);
    expect(shown[0]!.close).toHaveBeenCalledTimes(1);
    expect(bringForward).toHaveBeenCalledExactlyOnceWith(session);
  });

  it("a click on a session event whose session was removed still focuses the window but brings nothing forward (edge case 23)", () => {
    const { app, bringForward } = setup();
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify({}));
    app.store.remove(1);
    shown[0]!.onclick!();
    expect(windowFocus).toHaveBeenCalledTimes(1);
    expect(bringForward).not.toHaveBeenCalled();
  });

  it("a notify for a session never in state still shows, copy naming 'a session', and brings nothing forward", () => {
    const { app, bringForward } = setup();
    app.emit("notify", notify({ sessionId: 99 }));
    expect(shown[0]!.options.body).toBe("a session");
    shown[0]!.onclick!();
    expect(bringForward).not.toHaveBeenCalled();
  });

  it.each([
    [
      "a usage event",
      {
        event: "fiveHour",
        sessionId: null,
        usage: { window: "fiveHour", threshold: 80, resetsAt: "2026-12-01T10:00:00Z" },
      },
    ],
    [
      "a claudeCode event",
      {
        event: "claudeUpdated",
        sessionId: null,
        claudeCode: { from: "2.1.1", to: "2.1.2", status: "verified" },
      },
    ],
  ] as const)("a click on %s focuses the window and brings no session forward", (_n, patch) => {
    const { app, bringForward } = setup();
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify(patch as Partial<NotifyMessage>));
    expect(shown).toHaveLength(1);
    shown[0]!.onclick!();
    expect(windowFocus).toHaveBeenCalledTimes(1);
    expect(bringForward).not.toHaveBeenCalled();
  });

  it("a notify whose facts do not fit its event shows nothing", () => {
    const { app } = setup();
    app.emit("notify", notify({ event: "fiveHour", sessionId: null }));
    expect(shown).toHaveLength(0);
  });

  it("a refused Notification constructor is swallowed", () => {
    const { app } = setup();
    vi.stubGlobal(
      "Notification",
      class {
        static permission = "granted";
        constructor() {
          throw new Error("refused");
        }
      },
    );
    expect(() => app.emit("notify", notify({}))).not.toThrow();
  });
});

describe("initNotify — presence reporting (W5)", () => {
  it("reports on helloArrived (forced), even when unchanged", () => {
    const { app } = setup();
    app.emit("helloArrived");
    app.emit("helloArrived");
    expect(putPresence).toHaveBeenCalledTimes(2);
    expect(putPresence).toHaveBeenLastCalledWith({
      tab: expect.any(String),
      visible: false,
      focused: false,
      permission: "granted",
    });
  });

  it("does not report from the render tick while not connected, and does once connected", () => {
    const { app } = setup();
    app.render();
    expect(putPresence).not.toHaveBeenCalled();
    app.state.connection = "connected";
    app.render();
    app.render();
    expect(putPresence).toHaveBeenCalledTimes(1);
  });

  it("reports again when visibility changes", () => {
    const { app } = setup();
    app.state.connection = "connected";
    app.render();
    (document as unknown as { visibilityState: string }).visibilityState = "visible";
    docListeners["visibilitychange"]!();
    expect(putPresence).toHaveBeenCalledTimes(2);
  });
});

function visibleTab(): void {
  (document as unknown as { visibilityState: string }).visibilityState = "visible";
}

function cardCount(app: ReturnType<typeof createApp>): number {
  void app;
  return vi.mocked(buildNoticeCard).mock.calls.length;
}

describe("initNotify — card clock held under a modal (kb:adr/notifications-card-clock-held-while-a-modal-is-open)", () => {
  function inpage(app: ReturnType<typeof createApp>): void {
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify({ channel: "inpage" }));
  }

  it("does not start the clock while a modal is open, and starts it when the modal closes", () => {
    visibleTab();
    modalOpen = true;
    const { app } = setup();
    inpage(app);
    vi.setSystemTime(nowMs + 60_000);
    app.render();
    expect(removedAfter(app)).toBe(false);
    modalOpen = false;
    app.render();
    expect(cardCount(app)).toBe(1);
    // the clock started at close: still alive at +7.9s, gone at +8s
    vi.setSystemTime(nowMs + 60_000 + 7_900);
    app.render();
    expect(removedAfter(app)).toBe(false);
    vi.setSystemTime(nowMs + 60_000 + 8_000);
    app.render();
    expect(removedAfter(app)).toBe(true);
  });

  it("a card already counting keeps its full 8s after a modal closes over it", () => {
    visibleTab();
    const { app } = setup();
    inpage(app);
    app.render();
    modalOpen = true;
    vi.setSystemTime(nowMs + 60_000);
    app.render();
    expect(removedAfter(app)).toBe(false);
    modalOpen = false;
    app.render();
    expect(removedAfter(app)).toBe(false);
    vi.setSystemTime(nowMs + 60_000 + 7_900);
    app.render();
    expect(removedAfter(app)).toBe(false);
    vi.setSystemTime(nowMs + 60_000 + 8_000);
    app.render();
    expect(removedAfter(app)).toBe(true);
  });

  it("the chime waits for the modal to close", () => {
    visibleTab();
    modalOpen = true;
    const { app } = setup();
    inpage(app);
    app.render();
    expect(AudioCtx).not.toHaveBeenCalled();
    modalOpen = false;
    app.render();
    expect(AudioCtx).toHaveBeenCalledTimes(1);
  });

  it("a silent card never chimes", () => {
    visibleTab();
    const { app } = setup();
    app.store.upsert(makeSession({ id: 1 }));
    app.emit("notify", notify({ channel: "inpage", sound: false }));
    app.render();
    expect(AudioCtx).not.toHaveBeenCalled();
  });
});

function removedAfter(app: ReturnType<typeof createApp>): boolean {
  void app;
  return vi.mocked(reconcileKeyedOrder).mock.lastCall![1].length === 0;
}

describe("initNotify — --notify-top (kb:adr/notifications-card-stack-below-the-view-header)", () => {
  const top = () => stackStyle.setProperty.mock.calls.map((c) => c[1]);

  it("sits at the 52px floor when no anchor is laid out", () => {
    const { app } = setup();
    app.render();
    expect(stackStyle.setProperty).toHaveBeenCalledWith("--notify-top", "52px");
  });

  it("follows the lowest bottom of the laid-out anchors plus 8px", () => {
    const { app } = setup();
    for (const [sel, bottom] of [
      ["#banner", 78],
      ["#mainhead", 95],
      ["#effort-strip", 120],
      ["#density-toolbar", 84],
      ["#action-error", 60],
    ] as const) {
      Object.assign(anchorFor(sel), { shown: true, bottom });
    }
    app.render();
    expect(top().at(-1)).toBe("128px");
  });

  it("ignores an anchor that is not laid out, however low its stale rect", () => {
    const { app } = setup();
    Object.assign(anchorFor("#mainhead"), { shown: true, bottom: 95 });
    Object.assign(anchorFor("#effort-strip"), { shown: false, bottom: 400 });
    app.render();
    expect(top().at(-1)).toBe("103px");
  });

  it("never goes under the floor", () => {
    const { app } = setup();
    Object.assign(anchorFor("#density-toolbar"), { shown: true, bottom: 10 });
    app.render();
    expect(top().at(-1)).toBe("52px");
  });

  it("writes only on change", () => {
    const { app } = setup();
    Object.assign(anchorFor("#mainhead"), { shown: true, bottom: 95 });
    app.render();
    app.render();
    app.render();
    expect(stackStyle.setProperty).toHaveBeenCalledTimes(1);
    anchorFor("#mainhead").bottom = 140;
    app.render();
    expect(stackStyle.setProperty).toHaveBeenCalledTimes(2);
    expect(top().at(-1)).toBe("148px");
  });

  it("rounds a fractional bottom", () => {
    const { app } = setup();
    Object.assign(anchorFor("#banner"), { shown: true, bottom: 77.6 });
    app.render();
    expect(top().at(-1)).toBe("86px");
  });
});
