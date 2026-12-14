import type { ConnectionStatus } from "../app";
import { CONNECTING_WORD, RECONNECTING_WORD, UNREACHABLE } from "../connection/words";
import type { ConnectionHealthDescription } from "../render/masthead";

const CONNECTED: ConnectionHealthDescription = {
  health: "ok",
  word: "connected",
  title: "Connected to musterd",
};
const CONNECTING: ConnectionHealthDescription = {
  health: "pending",
  word: CONNECTING_WORD,
  title: "Connecting to musterd…",
};
const UPDATING: ConnectionHealthDescription = {
  health: "pending",
  word: RECONNECTING_WORD,
  title: "Restarting musterd for an update…",
};
const DOWN: ConnectionHealthDescription = {
  health: "down",
  word: RECONNECTING_WORD,
  title: `${UNREACHABLE} — ${RECONNECTING_WORD}`,
};

export function describeConnectionHealth(
  status: ConnectionStatus,
  override: { neutral: boolean } | null,
): ConnectionHealthDescription {
  if (status === "connected") return CONNECTED;
  if (status === "connecting") return CONNECTING;
  return override !== null && !override.neutral ? UPDATING : DOWN;
}
