import { describe, expect, it } from "vitest";
import { overlayForCloseCode, overlayText } from "./overlay";

// kb:anchor/terminal.ws close codes: 4000 superseded, 4001 pane_ended; everything else
// (1000/1001 shutdown, 1006 abnormal/daemon-down, or any other value) reads as
// "disconnected" — the bridge is down, not the session.
describe("overlayForCloseCode", () => {
  it("maps 4000 to 'superseded' (one-live-client takeover, INV-1)", () => {
    expect(overlayForCloseCode(4000)).toBe("superseded");
  });

  it("maps 4001 to 'ended' (PTY EOF / pane_ended)", () => {
    expect(overlayForCloseCode(4001)).toBe("ended");
  });

  it.each([1000, 1001, 1006, 1011, 0, 4002, 3999])(
    "maps every other close code to 'disconnected': %p",
    (code) => {
      expect(overlayForCloseCode(code)).toBe("disconnected");
    },
  );
});

describe("overlayText — Testable UI Elements: /disconnected|another window|session ended/", () => {
  it("matches the required pattern for 'superseded'", () => {
    expect(overlayText("superseded")).toMatch(/disconnected|another window|session ended/);
    expect(overlayText("superseded")).toContain("another window");
  });

  it("matches the required pattern for 'ended'", () => {
    expect(overlayText("ended")).toMatch(/disconnected|another window|session ended/);
    expect(overlayText("ended")).toBe("session ended");
  });

  it("matches the required pattern for 'disconnected'", () => {
    expect(overlayText("disconnected")).toMatch(/disconnected|another window|session ended/);
    expect(overlayText("disconnected")).toContain("disconnected");
  });
});

describe("shellEnded overlay (global terminal)", () => {
  it("reads the click-to-start text", () => {
    expect(overlayText("shellEnded")).toBe("shell ended — click to start a new one");
  });

  it("4001 maps to the endedKind given, default ended", () => {
    expect(overlayForCloseCode(4001, "shellEnded")).toBe("shellEnded");
    expect(overlayForCloseCode(4001)).toBe("ended");
  });

  it("4000 and other codes ignore endedKind", () => {
    expect(overlayForCloseCode(4000, "shellEnded")).toBe("superseded");
    expect(overlayForCloseCode(1006, "shellEnded")).toBe("disconnected");
  });
});
