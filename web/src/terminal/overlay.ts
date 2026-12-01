// Pure close-code -> overlay mapping for the terminal bridge (kb:anchor/terminal.ws close
// codes; design-system §7 terminal rules). Kept separate from pane.ts's DOM/socket code
// so it's Vitest-testable without a real WebSocket (docs/conventions.md).
export type OverlayKind = "disconnected" | "superseded" | "ended" | "shellEnded";

/** `4000 superseded` / `4001 pane_ended` are the only server-initiated codes with their
 * own meaning; every other close (1000/1001 shutdown, 1006 abnormal/daemon-down, or any
 * other value) reads as "disconnected" — the bridge is down, not the session. */
export function overlayForCloseCode(code: number, endedKind: OverlayKind = "ended"): OverlayKind {
  if (code === 4000) return "superseded";
  if (code === 4001) return endedKind;
  return "disconnected";
}

/** One overlay element per live surface, its text always matching
 * `/disconnected|another window|session ended/`. */
export function overlayText(kind: OverlayKind): string {
  switch (kind) {
    case "superseded":
      return "live view opened in another window — click to take back";
    case "ended":
      return "session ended";
    case "shellEnded":
      return "shell ended — click to start a new one";
    case "disconnected":
      return "disconnected — daemon down";
  }
}
