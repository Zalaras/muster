// Harness for the notifications journeys (plan notifications). Claude Code is faked by hook and
// status-line POSTs (helpers/payloads.ts); the browser is faked at its notification boundary:
// an init script replaces `window.Notification` with a recorder and pins what the page reports
// as its visibility and focus, because Playwright cannot make a real tab hidden or a real
// browser grant or refuse permission mid-test. Everything past that boundary is the real
// dashboard talking to the real daemon: the tab's presence reports (PUT /api/notify/presence),
// the daemon's choice of tab and channel, the `notify` message and what the client does with it.
//
// Locators follow the plan's Testable UI Elements table: the Settings dialog's tab row and
// Notifications panel, the switches, the delivery radios, the threshold selects, Allow, Send
// test notification and its status line, the in-page stack and its cards.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  type APIRequestContext,
  expect,
  type Locator,
  type Page,
  type ScratchDaemon,
  settleFor,
} from "./fixtures";
import {
  envelopedSessionStart,
  envelopedStatusLineFull,
  rawPermissionRequest,
  rawStop,
  rawStopFailure,
  rawUserPromptSubmit,
} from "./payloads";
import {
  envelopeOpts,
  launchSession,
  scratchDirectory,
  type SessionObject,
  sessionCard,
  stateBadge,
} from "./session";
import { settingsTab } from "../../render/helpers/notifications";
import { HookFeed } from "./state-transitions";
import { openSettingsDialog } from "./theme";

// The Settings dialog's section tab is pure DOM and lives in the render tier's helper
// (web/render/helpers/notifications.ts), written once for both tiers.
export { settingsTab };

const execFileAsync = promisify(execFile);

export type NotifyPermission = "granted" | "denied" | "default";

export interface NotifyStubOptions {
  /** `document.visibilityState === "visible"` as the page reports it. Default true. */
  visible?: boolean;
  /** `document.hasFocus()` as the page reports it. Default false (a tab the developer is not in). */
  focused?: boolean;
  /** `Notification.permission` at load. Default granted. */
  permission?: NotifyPermission;
  /** What `Notification.requestPermission()` resolves to, setting `Notification.permission` to it
   * (`default` leaves it unchanged, as a dismissed prompt does). Default granted. */
  requestResult?: NotifyPermission;
}

/** What a recorded `new Notification(title, options)` carried. */
export interface BrowserNotification {
  title: string;
  body: string;
  silent: boolean | null;
  closed: boolean;
}

export interface PresenceBody {
  tab: string;
  visible: boolean;
  focused: boolean;
  permission: string;
}

interface NotifyTestApi {
  list(): BrowserNotification[];
  click(index: number): void;
  set(p: { visible?: boolean; focused?: boolean }): void;
  focusCalls(): number;
}

// Runs in the page before any of its own scripts. Self-contained: it is serialised.
function installStub(opts: Required<NotifyStubOptions>): void {
  const state = { visible: opts.visible, focused: opts.focused, permission: opts.permission };
  const records: Array<{
    title: string;
    options: NotificationOptions;
    closed: boolean;
    instance: EventTarget;
  }> = [];
  let focusCalls = 0;

  class FakeNotification extends EventTarget {
    static get permission(): NotificationPermission {
      return state.permission;
    }
    static requestPermission(
      callback?: (permission: NotificationPermission) => void,
    ): Promise<NotificationPermission> {
      if (opts.requestResult !== "default") state.permission = opts.requestResult;
      callback?.(state.permission);
      return Promise.resolve(state.permission);
    }
    clickHandler: ((ev: Event) => unknown) | null = null;
    record: { closed: boolean };
    constructor(title: string, options: NotificationOptions = {}) {
      super();
      const record = { title, options, closed: false, instance: this as EventTarget };
      this.record = record;
      records.push(record);
      this.addEventListener("click", (ev) => this.clickHandler?.call(this, ev));
    }
    get onclick(): ((ev: Event) => unknown) | null {
      return this.clickHandler;
    }
    set onclick(fn: ((ev: Event) => unknown) | null) {
      this.clickHandler = fn;
    }
    close(): void {
      this.record.closed = true;
      this.dispatchEvent(new Event("close"));
    }
  }

  Object.defineProperty(window, "Notification", {
    configurable: true,
    writable: true,
    value: FakeNotification,
  });
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => (state.visible ? "visible" : "hidden"),
  });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => !state.visible });
  document.hasFocus = () => state.focused;

  const nativeFocus = window.focus.bind(window);
  window.focus = () => {
    focusCalls += 1;
    nativeFocus();
  };

  const api: NotifyTestApi = {
    list: () =>
      records.map((r) => ({
        title: r.title,
        body: r.options.body ?? "",
        silent: r.options.silent ?? null,
        closed: r.closed,
      })),
    click: (index) => {
      const record = records[index];
      if (!record) throw new Error(`no recorded notification at index ${index}`);
      record.instance.dispatchEvent(new Event("click"));
    },
    set: (p) => {
      if (p.visible !== undefined && p.visible !== state.visible) {
        state.visible = p.visible;
        document.dispatchEvent(new Event("visibilitychange"));
      }
      if (p.focused !== undefined && p.focused !== state.focused) {
        state.focused = p.focused;
        window.dispatchEvent(new Event(p.focused ? "focus" : "blur"));
      }
    },
    focusCalls: () => focusCalls,
  };
  (window as unknown as { __notifyTest: NotifyTestApi }).__notifyTest = api;
}

/**
 * One dashboard tab with the browser faked at its notification boundary. Open it before the
 * first `goto`; every navigation of the page carries the stub. `reportsPresence` reads the
 * tab's own PUT /api/notify/presence traffic — the only honest signal that the daemon has been
 * told what this tab looks like before a hook is posted.
 */
export class NotifyTab {
  private readonly puts: Array<{ body: PresenceBody; status: number }> = [];

  private constructor(readonly page: Page) {
    page.on("response", (res) => {
      const req = res.request();
      if (req.method() !== "PUT" || new URL(res.url()).pathname !== "/api/notify/presence") return;
      try {
        this.puts.push({ body: req.postDataJSON() as PresenceBody, status: res.status() });
      } catch {
        // A body that is not JSON is the daemon's 400 to answer, not this tracker's.
      }
    });
  }

  static async open(page: Page, opts: NotifyStubOptions = {}): Promise<NotifyTab> {
    await page.addInitScript(installStub, {
      visible: opts.visible ?? true,
      focused: opts.focused ?? false,
      permission: opts.permission ?? "granted",
      requestResult: opts.requestResult ?? "granted",
    });
    return new NotifyTab(page);
  }

  async goto(daemon: ScratchDaemon): Promise<void> {
    await this.page.goto(daemon.dashboardUrl);
  }

  /** The newest presence the daemon accepted (200) for this page, or null before any. */
  accepted(): PresenceBody | null {
    const ok = this.puts.filter((p) => p.status === 200);
    return ok.length > 0 ? (ok[ok.length - 1]?.body ?? null) : null;
  }

  /** How many presence reports the daemon has accepted for this page (one per hello at least). */
  acceptedCount(): number {
    return this.puts.filter((p) => p.status === 200).length;
  }

  /** Waits until the daemon has accepted a presence report matching `expected`. */
  async reportsPresence(expected: Partial<Omit<PresenceBody, "tab">>): Promise<void> {
    await expect
      .poll(() => this.accepted(), {
        message: "waiting for the daemon to accept this tab's presence",
      })
      .toMatchObject(expected);
  }

  /** The id the page passed as /ws?tab=, read off its presence reports. */
  tabId(): string {
    const first = this.puts[0]?.body.tab;
    if (!first) throw new Error("this tab has not reported presence yet");
    return first;
  }

  /** Changes what the page reports as its visibility / focus, as the browser would by event. */
  async setPresence(p: { visible?: boolean; focused?: boolean }): Promise<void> {
    await this.page.evaluate(
      (next) => (window as unknown as { __notifyTest: NotifyTestApi }).__notifyTest.set(next),
      p,
    );
  }

  /** Browser notifications this page constructed, oldest first. */
  async notifications(): Promise<BrowserNotification[]> {
    return await this.page.evaluate(() =>
      (window as unknown as { __notifyTest: NotifyTestApi }).__notifyTest.list(),
    );
  }

  /** Fires the click a user's click on browser notification `index` would. */
  async clickNotification(index: number): Promise<void> {
    await this.page.evaluate(
      (i) => (window as unknown as { __notifyTest: NotifyTestApi }).__notifyTest.click(i),
      index,
    );
  }

  /** How many times the page called window.focus() — a notification click bringing the tab forward. */
  async focusCalls(): Promise<number> {
    return await this.page.evaluate(() =>
      (window as unknown as { __notifyTest: NotifyTestApi }).__notifyTest.focusCalls(),
    );
  }
}

/** Opens a tab with the browser faked, loads the dashboard and waits for the daemon to hold its presence. */
export async function openNotifyTab(
  page: Page,
  daemon: ScratchDaemon,
  opts: NotifyStubOptions = {},
): Promise<NotifyTab> {
  const tab = await NotifyTab.open(page, opts);
  await tab.goto(daemon);
  await tab.reportsPresence({
    visible: opts.visible ?? true,
    focused: opts.focused ?? false,
    permission: opts.permission ?? "granted",
  });
  return tab;
}

/** Every browser notification across tabs, in tab order. */
export async function allNotifications(...tabs: NotifyTab[]): Promise<BrowserNotification[]> {
  const lists = await Promise.all(tabs.map((t) => t.notifications()));
  return lists.flat();
}

// --- sessions and hooks ---

export interface LiveSession {
  session: SessionObject;
  title: string;
  claudeId: string;
  feed: HookFeed;
}

/** Launches titled sessions through the real POST /api/sessions and binds each with an enveloped
 * SessionStart. The page must already have loaded the dashboard (the launch uses its cookie). */
export class SessionRig {
  private readonly cleanups: Array<() => Promise<void>> = [];

  constructor(
    private readonly page: Page,
    private readonly request: APIRequestContext,
    private readonly daemon: ScratchDaemon,
  ) {}

  async launch(title: string): Promise<LiveSession> {
    const dir = await scratchDirectory();
    this.cleanups.push(dir.cleanup);
    const session = await launchSession(this.page, this.daemon, { directory: dir.path, title });
    const claudeId = `claude-${title}`;
    const feed = new HookFeed(this.request, this.daemon, claudeId);
    await feed.post(envelopedSessionStart(claudeId, await envelopeOpts(session, this.daemon)));
    return { session, title, claudeId, feed };
  }

  async cleanup(): Promise<void> {
    await Promise.all(this.cleanups.map((c) => c()));
  }
}

/** Text no notification may ever carry (INV-N6): a prompt and a reply a hook delivers. */
export const SECRET_PROMPT = "SECRET-PROMPT-TEXT-7731";
export const SECRET_REPLY = "SECRET-REPLY-TEXT-4410";

/** A turn opens and a permission prompt waits: the card reads needs input. */
export async function askPermission(
  page: Page,
  live: LiveSession,
  opts: { promptId?: string } = {},
): Promise<void> {
  const promptId = opts.promptId ?? "p-perm";
  await live.feed.post(rawUserPromptSubmit(live.claudeId, { promptId, prompt: SECRET_PROMPT }));
  await live.feed.post(rawPermissionRequest(live.claudeId, promptId));
  await expect(stateBadge(sessionCard(page, live.title))).toHaveText(/needs input/i);
}

/** A turn opens and ends in an API error: the card reads failed. */
export async function failTurn(
  page: Page,
  live: LiveSession,
  opts: { error?: string; promptId?: string } = {},
): Promise<void> {
  const promptId = opts.promptId ?? "p-fail";
  await live.feed.post(rawUserPromptSubmit(live.claudeId, { promptId, prompt: SECRET_PROMPT }));
  await live.feed.post(
    rawStopFailure(live.claudeId, {
      promptId,
      error: opts.error ?? "server_error",
      lastAssistantMessage: SECRET_REPLY,
    }),
  );
  await expect(stateBadge(sessionCard(page, live.title))).toHaveText(/failed/i);
}

/** A turn opens and closes: the card reads idle. */
export async function closeTurn(
  page: Page,
  live: LiveSession,
  opts: { promptId?: string } = {},
): Promise<void> {
  const promptId = opts.promptId ?? "p-done";
  await live.feed.post(rawUserPromptSubmit(live.claudeId, { promptId, prompt: SECRET_PROMPT }));
  await live.feed.post(rawStop(live.claudeId, { promptId, lastAssistantMessage: SECRET_REPLY }));
  await expect(stateBadge(sessionCard(page, live.title))).toHaveText(/idle/i);
}

/** Waits for a session's posted hooks to be persisted and applied, then holds, so an absence
 * asserted afterwards cannot pass merely because the daemon had not got to the event yet. */
export async function hooksApplied(page: Page, live: LiveSession): Promise<void> {
  await live.feed.persisted(page);
  await settleFor(page, 1000);
}

export interface UsagePost {
  fiveHourPct?: number;
  fiveHourResetsAt?: number;
  sevenDayPct?: number;
  sevenDayResetsAt?: number;
}

/** A status-line post for `live` carrying account usage. The real status line posts in close
 * pairs (kb:fact/status-posts-arrive-in-pairs), so this sends the same body twice. */
export async function postUsage(
  daemon: ScratchDaemon,
  live: LiveSession,
  usage: UsagePost,
): Promise<void> {
  const body = envelopedStatusLineFull(live.claudeId, {
    ...(await envelopeOpts(live.session, daemon)),
    ...usage,
  });
  for (let i = 0; i < 2; i++) {
    await live.feed.postStatus(body);
  }
}

// --- Settings dialog ---

/** Opens Settings on its Notifications tab and returns the dialog. */
export async function openNotificationsTab(page: Page): Promise<Locator> {
  const dialog = await openSettingsDialog(page);
  await settingsTab(dialog, "Notifications").click();
  await expect(settingsTab(dialog, "Notifications")).toHaveAttribute("aria-selected", "true");
  return dialog;
}

export function notificationsPanel(dialog: Locator): Locator {
  return dialog.getByRole("tabpanel", { name: "Notifications" });
}

export function notifyMeSwitch(dialog: Locator): Locator {
  return dialog.getByRole("switch", { name: "Notify me", exact: true });
}

export function playSoundSwitch(dialog: Locator): Locator {
  return dialog.getByRole("switch", { name: "Play a sound", exact: true });
}

export type DeliveryChoice = "Auto" | "Browser" | "In page";

/** A delivery radio. Its label may carry the one-line description beneath, so match the leading name. */
export function deliveryRadio(dialog: Locator, choice: DeliveryChoice): Locator {
  const lead = choice === "In page" ? /^In page\b/ : new RegExp(`^${choice}\\b`);
  return dialog.getByRole("radio", { name: lead });
}

export type EventSwitchName =
  | "Waiting for permission"
  | "Turn finished"
  | "Turn failed"
  | "Session ended"
  | "5-hour usage passes"
  | "Weekly usage passes"
  | "Usage limit resets"
  | "Claude Code is updated";

export function eventSwitch(dialog: Locator, name: EventSwitchName): Locator {
  // The two usage rows carry their threshold select beside the label, so match the leading name.
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return dialog.getByRole("switch", { name: new RegExp(`^${escaped}`) });
}

export function thresholdSelect(dialog: Locator, window: "5-hour" | "Weekly"): Locator {
  return dialog.getByRole("combobox", { name: `${window} threshold`, exact: true });
}

export function allowButton(dialog: Locator): Locator {
  return dialog.getByRole("button", { name: "Allow", exact: true });
}

export function sendTestButton(dialog: Locator): Locator {
  return dialog.getByRole("button", { name: "Send test notification", exact: true });
}

export function testResult(dialog: Locator): Locator {
  return notificationsPanel(dialog).getByRole("status");
}

/** The Permission section's state word. */
export function permissionState(dialog: Locator): Locator {
  return notificationsPanel(dialog).getByText(/^(Allowed|Not asked yet|Blocked)$/);
}

// --- in-page stack ---

export function inPageStack(page: Page): Locator {
  return page.getByRole("region", { name: "Notifications" });
}

/** A card's body button, found by its title text (the title and body are sibling spans). */
export function inPageCard(page: Page, title: string | RegExp): Locator {
  return inPageStack(page).getByRole("button", { name: title });
}

export function dismissButtons(page: Page): Locator {
  return inPageStack(page).getByRole("button", { name: "Dismiss notification" });
}

// --- setup through the daemon's own API ---

/** PUT /api/prefs with a partial `notifications` object, as setup (the Settings dialog is the
 * journey where a test is about the control itself). */
export async function putNotificationPrefs(
  page: Page,
  daemon: ScratchDaemon,
  notifications: Record<string, unknown>,
): Promise<void> {
  const res = await page.request.put(`${daemon.baseURL}/api/prefs`, { data: { notifications } });
  if (res.status() !== 200 && res.status() !== 204) {
    throw new Error(`PUT /api/prefs failed: ${res.status()} ${await res.text()}`);
  }
}

/** A kv row's value, read through the sqlite3 CLI (read-only) — the oracle for what the daemon
 * has remembered, e.g. `notify.claudeCode`. Null when the key is absent. */
export async function readKv(dbPath: string, key: string): Promise<string | null> {
  const escaped = key.replace(/'/g, "''");
  const { stdout } = await execFileAsync("sqlite3", [
    "-json",
    "-readonly",
    dbPath,
    `SELECT value FROM kv WHERE key = '${escaped}';`,
  ]);
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  const rows = JSON.parse(trimmed) as Array<{ value: string }>;
  return rows[0]?.value ?? null;
}

/** Epoch seconds of the fixed far-future instant the status-line builders default to. */
export const RESET_BASE = 4070908800;
export const FIVE_HOURS = 5 * 60 * 60;
export const SEVEN_DAYS = 7 * 24 * 60 * 60;

/** The daemon's per-session notification memory (`notify_session`), oldest id first. */
export async function notifyRows(
  dbPath: string,
): Promise<Array<{ session_id: number; event: string }>> {
  const { stdout } = await execFileAsync("sqlite3", [
    "-json",
    "-readonly",
    dbPath,
    "SELECT session_id, event FROM notify_session ORDER BY session_id;",
  ]);
  const trimmed = stdout.trim();
  return trimmed ? (JSON.parse(trimmed) as Array<{ session_id: number; event: string }>) : [];
}

/** `major.minor.patch` with the patch incremented: a version above whatever Muster has verified. */
export function bumpPatch(version: string): string {
  const parts = version.split(".");
  const patch = Number(parts[2]);
  if (parts.length !== 3 || Number.isNaN(patch)) throw new Error(`not a semver: ${version}`);
  return `${parts[0]}.${parts[1]}.${patch + 1}`;
}

/** The titles of the browser notifications a tab constructed, oldest first. */
export async function notificationTitles(tab: NotifyTab): Promise<string[]> {
  return (await tab.notifications()).map((n) => n.title);
}
