// Mark as unread raced by a state change answers 409 not_idle and the dispatcher shows
// nothing — no action-error line. Only the DOM seams initActions needs are mocked.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { App } from "../app";
import { makeSession } from "../sessions/testfixtures";

vi.mock("../api/sessions", () => ({
  setSessionUnread: vi.fn(),
}));
vi.mock("../dom", () => ({ requireElement: () => ({}) }));
vi.mock("../render/actionerror", () => ({ renderActionError: vi.fn() }));
vi.mock("../render/confirm", () => ({
  initConfirmDialogs: () => ({ openEnd: vi.fn(), openRemove: vi.fn(), closeAll: vi.fn() }),
}));

import { setSessionUnread } from "../api/sessions";
import { renderActionError } from "../render/actionerror";
import { initActions } from "./actions";

afterEach(() => {
  vi.resetAllMocks();
});

function fakeApp(): App {
  return {
    store: { values: () => [makeSession({ id: 4 })] },
    on: vi.fn(),
    onRender: vi.fn(),
    render: vi.fn(),
  } as unknown as App;
}

describe("dispatch markUnread (W2, REQ-34)", () => {
  it("shows no error and writes no action-error line when the daemon answers 409 not_idle", async () => {
    vi.mocked(setSessionUnread).mockResolvedValue({
      ok: false,
      error: { code: "not_idle", message: "session is not idle" },
    });
    const actions = initActions(fakeApp());
    actions.dispatch("markUnread", 4);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(setSessionUnread).toHaveBeenCalledWith(4, true);
    expect(renderActionError).not.toHaveBeenCalled();
  });

  it("sends unread false for markRead", () => {
    vi.mocked(setSessionUnread).mockResolvedValue({ ok: true, value: null });
    initActions(fakeApp()).dispatch("markRead", 4);
    expect(setSessionUnread).toHaveBeenCalledWith(4, false);
  });
});
