// The one module for the daemon's `/ws` connection (docs/conventions.md — "one WebSocket
// client module owns the daemon connection"). `terminal/pane.ts` separately constructs
// its own per-surface `/ws/terminal/{id}` and `/ws/shell/{id}` sockets — a different
// concern (one live client per terminal/shell target), not the daemon connection this
// module owns.
//
// Owns: connecting, reconnecting with backoff, and dispatching parsed messages to
// handlers. Message parsing lives in protocol/messages.ts and the protocol-version gate
// in protocol/hello.ts; this module just wires the socket lifecycle to them.
import type { Group, UngroupedLayout } from "./protocol/groups";
import { type ClaudeCodeInfo, type Hello, isSupportedProtocolVersion } from "./protocol/hello";
import { type DocChanged, type Message, type Snapshot, parseMessage } from "./protocol/messages";
import type { NotifyMessage } from "./protocol/notify";
import type { Prefs } from "./protocol/prefs";
import type { Session } from "./protocol/session";
import type { ClaudeFamily } from "./protocol/theme";
import type { TerminalInfo } from "./protocol/terminals";
import type { UpdateInfo } from "./protocol/update";
import type { Usage } from "./protocol/usage";

const RECONNECT_BASE_MS = 500;
const RECONNECT_CAP_MS = 8000;

/** The one place `ws(s)://<host>/<path>` gets built —
 * `main.ts` and `doc.ts` both call this for the daemon's `/ws` socket; `terminal/pane.ts`
 * builds its per-surface `/ws/terminal/{id}` and `/ws/shell/{id}` sockets off the same
 * rule instead of a third hand-copied `location.protocol === "https:" ? "wss:" : "ws:"`. */
export function wsUrl(path: string, query?: Record<string, string>): string {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const search = query ? `?${new URLSearchParams(query).toString()}` : "";
  return `${protocol}//${location.host}${path}${search}`;
}

/** 500ms doubling per attempt, capped at 8s. Pure — Vitest covers the schedule. */
export function backoffDelay(attempt: number): number {
  return Math.min(RECONNECT_BASE_MS * 2 ** attempt, RECONNECT_CAP_MS);
}

export interface WsClientHandlers {
  onConnecting?: () => void;
  onHello?: (hello: Hello) => void;
  /** Every hello, matched or protocol-mismatched — fires before the version gate below,
   * so a subscriber (features/updaterestart.ts, kb:adr/update-restart-reloads-dashboard)
   * can act before `onProtocolMismatch` would otherwise run. */
  onHelloArrived?: () => void;
  onSnapshot?: (snapshot: Snapshot) => void;
  onSessionUpsert?: (session: Session) => void;
  onPrefs?: (prefs: Prefs) => void;
  onUsage?: (usage: Usage) => void;
  onSessionRemoved?: (id: number) => void;
  onClaudeTheme?: (family: ClaudeFamily) => void;
  onClaudeCode?: (claudeCode: ClaudeCodeInfo) => void;
  onUpdate?: (update: UpdateInfo) => void;
  onDocChanged?: (docChanged: DocChanged) => void;
  onTerminals?: (sessionId: number, rev: number, terminals: TerminalInfo[]) => void;
  onGroups?: (groups: Group[], ungrouped: UngroupedLayout) => void;
  onNotify?: (notify: NotifyMessage) => void;
  onDisconnected?: () => void;
  onProtocolMismatch?: (protocolVersion: number) => void;
}

/** Minimal surface WsClient needs from a socket — real `WebSocket` satisfies it. */
export interface SocketLike {
  addEventListener(type: "open", listener: () => void): void;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
  addEventListener(type: "close", listener: () => void): void;
  addEventListener(type: "error", listener: () => void): void;
  close(): void;
}

export type SocketFactory = (url: string) => SocketLike;

// The only place a real WebSocket is constructed. Injectable so Vitest can drive
// `WsClient` with a fake socket instead of a real one (docs/conventions.md — Vitest
// covers logic only, no real sockets).
const defaultSocketFactory: SocketFactory = (url) => new WebSocket(url);

export class WsClient {
  private readonly url: string;
  private readonly handlers: WsClientHandlers;
  private readonly socketFactory: SocketFactory;
  private socket: SocketLike | null = null;
  private attempt = 0;

  constructor(
    url: string,
    handlers: WsClientHandlers,
    socketFactory: SocketFactory = defaultSocketFactory,
  ) {
    this.url = url;
    this.handlers = handlers;
    this.socketFactory = socketFactory;
  }

  start(): void {
    this.connect();
  }

  private connect(): void {
    this.handlers.onConnecting?.();
    const socket = this.socketFactory(this.url);
    this.socket = socket;

    socket.addEventListener("message", (event: MessageEvent) => {
      this.handleRawMessage(event.data);
    });

    socket.addEventListener("close", () => {
      if (this.socket !== socket) return; // superseded by a newer socket already
      this.socket = null;
      this.handlers.onDisconnected?.();
      this.scheduleReconnect();
    });

    socket.addEventListener("error", () => {
      socket.close();
    });
  }

  private handleRawMessage(data: unknown): void {
    if (typeof data !== "string") return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      return;
    }
    this.dispatch(parseMessage(parsed));
  }

  /** Applies one already-parsed message. Exposed so Vitest can test dispatch and the
   * protocol-version gate without a socket at all. */
  dispatch(message: Message | null): void {
    if (!message) return;
    if (message.type === "hello") {
      this.handlers.onHelloArrived?.();
      if (!isSupportedProtocolVersion(message.protocolVersion)) {
        this.handlers.onProtocolMismatch?.(message.protocolVersion);
        return;
      }
      this.attempt = 0;
      this.handlers.onHello?.(message);
      return;
    }
    if (message.type === "sessionUpsert") {
      this.handlers.onSessionUpsert?.(message.session);
      return;
    }
    if (message.type === "prefs") {
      this.handlers.onPrefs?.(message.prefs);
      return;
    }
    if (message.type === "usage") {
      this.handlers.onUsage?.(message.usage);
      return;
    }
    if (message.type === "sessionRemoved") {
      this.handlers.onSessionRemoved?.(message.id);
      return;
    }
    if (message.type === "claudeTheme") {
      this.handlers.onClaudeTheme?.(message.family);
      return;
    }
    if (message.type === "claudeCode") {
      this.handlers.onClaudeCode?.(message.claudeCode);
      return;
    }
    if (message.type === "update") {
      this.handlers.onUpdate?.(message.update);
      return;
    }
    if (message.type === "docChanged") {
      this.handlers.onDocChanged?.(message);
      return;
    }
    if (message.type === "terminals") {
      this.handlers.onTerminals?.(message.sessionId, message.rev, message.terminals);
      return;
    }
    if (message.type === "groups") {
      this.handlers.onGroups?.(message.groups, message.ungrouped);
      return;
    }
    if (message.type === "notify") {
      this.handlers.onNotify?.(message);
      return;
    }
    this.handlers.onSnapshot?.(message);
  }

  private scheduleReconnect(): void {
    const delay = backoffDelay(this.attempt);
    this.attempt += 1;
    setTimeout(() => this.connect(), delay);
  }
}
