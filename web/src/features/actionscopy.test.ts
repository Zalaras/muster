// The Stop/Remove confirm dialog body-text composition — pure
// (no DOM), so it's tested directly. render/confirm.ts's `initConfirmDialogs`, which only
// ever assigns the strings these produce to `textContent`, is untestable further without
// jsdom (docs/conventions.md defers DOM construction to Playwright) and isn't covered here.
import { describe, expect, it } from "vitest";
import type { Session } from "../protocol/session";
import {
  batchReport,
  endDialogBody,
  removeDialogBody,
  removeManyBody,
  removeManyConfirm,
  removeManyTitle,
  stopManyBody,
  stopManyConfirm,
  stopManyTitle,
} from "./actionscopy";
import { makeRepo, makeSession as sharedSession } from "../sessions/testfixtures";

/** A titled session bound to a Claude session id, in bob's checkout. */
function makeSession(overrides: Partial<Session> & { id: number }): Session {
  return sharedSession({
    title: "some-session",
    stateSince: "2026-08-27T00:00:00Z",
    directory: "/Users/bob/code/muster",
    claudeSessionId: "claude-sess",
    createdAt: "2026-08-26T23:00:00Z",
    ...overrides,
  });
}

describe("endDialogBody", () => {
  it("names the session by title and directory basename (no repo) and never mentions Resume-can't", () => {
    const session = makeSession({ id: 1, title: "fix auth", directory: "/Users/bob/muster" });
    expect(endDialogBody(session)).toBe(
      "fix auth — muster. Kills the tmux pane and the claude inside it. The card stays in the rail " +
        "as ended — Resume can pick the conversation back up if this was a slip.",
    );
  });

  it("falls back to 'untitled' when the session has no title (same rule as the card)", () => {
    const session = makeSession({ id: 1, title: null, directory: "/Users/bob/muster" });
    expect(endDialogBody(session)).toContain("untitled — muster.");
  });

  it("uses 'repo / branch' when the session has a repo, matching buildCardViewModel's repoLine", () => {
    const session = makeSession({
      id: 1,
      title: "fix auth",
      repo: makeRepo({ name: "muster", branch: "plan/foo", isWorktree: false }),
    });
    expect(endDialogBody(session)).toContain("fix auth — muster / plan/foo.");
  });

  it("does not vary with session.alive — End's copy is the same whether or not the session is alive", () => {
    const alive = makeSession({ id: 1, title: "fix auth", alive: true });
    const dead = makeSession({ id: 1, title: "fix auth", alive: false });
    expect(endDialogBody(alive)).toBe(endDialogBody(dead));
  });
});

describe("removeDialogBody", () => {
  it("omits the 'ends the session first' clause when the session is already not alive", () => {
    const session = makeSession({
      id: 1,
      title: "fix auth",
      directory: "/Users/bob/muster",
      alive: false,
    });
    expect(removeDialogBody(session)).toBe(
      "fix auth — muster. Deletes it from Muster for good — the card disappears and it can no longer " +
        "be resumed from here.",
    );
  });

  it("inserts E9's exact 'This ends the session first.' clause when the session is still alive", () => {
    const session = makeSession({
      id: 1,
      title: "fix auth",
      directory: "/Users/bob/muster",
      alive: true,
    });
    expect(removeDialogBody(session)).toBe(
      "fix auth — muster. This ends the session first. Deletes it from Muster for good — the card " +
        "disappears and it can no longer be resumed from here.",
    );
  });

  it("falls back to 'untitled' when the session has no title, same as endDialogBody", () => {
    const session = makeSession({ id: 1, title: null, alive: false });
    expect(removeDialogBody(session)).toContain("untitled — muster.");
  });
});

describe("actionscopy — batchReport (REQ-27)", () => {
  const phrase = "Not every session was handled — some were skipped or failed.";

  it("is null for a batch that did everything it was asked", () => {
    expect(batchReport({ done: [1, 2], skipped: [], failed: [] })).toBeNull();
    expect(batchReport({ done: [], skipped: [], failed: [] })).toBeNull();
  });

  it("reports a skipped id", () => {
    expect(batchReport({ done: [1], skipped: [2], failed: [] })).toBe(phrase);
  });

  it("reports a failed id", () => {
    expect(batchReport({ done: [1], skipped: [], failed: [2] })).toBe(phrase);
  });

  it("reports both, in the same fixed phrase, and never lists ids", () => {
    const text = batchReport({ done: [], skipped: [41], failed: [42] });
    expect(text).toBe(phrase);
    expect(text).not.toMatch(/4[12]/);
  });
});

// The strings below are transcribed from the plan's Testable UI Elements table, not read back from
// the module.
describe("actionscopy — bulk Stop (W12)", () => {
  it.each([
    [1, "Stop 1 session?", "Stop 1"],
    [2, "Stop 2 sessions?", "Stop 2"],
    [12, "Stop 12 sessions?", "Stop 12"],
  ])("for %i sessions the dialog reads %j and its button %j", (n, title, confirm) => {
    expect(stopManyTitle(n)).toBe(title);
    expect(stopManyConfirm(n)).toBe(confirm);
  });

  it("the body explains that a stopped session stays, resumable", () => {
    expect(stopManyBody(false)).toBe(
      "Each is stopped the way Stop does: it stays in the rail as ended and can be resumed.",
    );
  });

  it("a header's Stop all… adds that the group stays; the selection bar's does not", () => {
    expect(stopManyBody(true)).toBe(`${stopManyBody(false)} The group stays.`);
    expect(stopManyBody(false)).not.toContain("group");
  });
});

describe("actionscopy — bulk Remove (W12)", () => {
  it.each([
    [1, "Remove 1 session?", "Remove 1"],
    [2, "Remove 2 sessions?", "Remove 2"],
    [30, "Remove 30 sessions?", "Remove 30"],
  ])("for %i sessions the dialog reads %j and its button %j", (n, title, confirm) => {
    expect(removeManyTitle(n)).toBe(title);
    expect(removeManyConfirm(n)).toBe(confirm);
  });

  it("with live sessions the body says how many are stopped first", () => {
    expect(removeManyBody(2)).toBe(
      "2 of them are alive and will be stopped first. A removed session cannot be resumed.",
    );
    expect(removeManyBody(1)).toBe(
      "1 of them are alive and will be stopped first. A removed session cannot be resumed.",
    );
  });

  it("with none alive the stopped-first sentence is absent", () => {
    expect(removeManyBody(0)).toBe("A removed session cannot be resumed.");
  });

  it.each([0, 1, 2, 9])("every body matches the table's pattern for %i live", (live) => {
    expect(removeManyBody(live)).toMatch(
      /^(\d+ of them are alive and will be stopped first\. )?A removed session cannot be resumed\.$/,
    );
  });
});
