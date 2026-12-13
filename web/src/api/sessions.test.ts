import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "../protocol/session";
import {
  closeTerminal,
  createShell,
  createTerminal,
  dismissEffortWarning,
  endSession,
  endSessions,
  fetchPane,
  putNote,
  putSessionOrder,
  putSessionsGroup,
  removeSession,
  removeSessions,
  renameTerminal,
  restartSessions,
  resumeSession,
  setSessionUnread,
} from "./sessions";
import { fakeResponse, fakeStatusResponse } from "./testfakes";
import { makeSession } from "../sessions/testfixtures";

const validSession: Session = makeSession({
  id: 1,
  title: null,
  state: "started",
  directory: "/Users/bob/code/muster",
  firstLaunchHere: true,
  railPos: 0,
});

const endedSession: Session = {
  ...validSession,
  alive: false,
  endedAt: "2026-08-22T00:05:00Z",
};

describe("sessions — endSession (POST /api/sessions/{id}/end, kb:anchor/sessions.end)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts to the id-scoped end endpoint and decodes the 200 Session response (alive:false, endedAt set)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, endedSession));
    const result = await endSession(1);
    expect(result).toEqual({ ok: true, value: endedSession });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/1/end", {
      method: "POST",
      credentials: "same-origin",
    });
  });

  it("falls back to a generic error when the success body is not a valid Session", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { not: "a session" }));
    const result = await endSession(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

describe("sessions — resumeSession (POST /api/sessions/{id}/resume, kb:anchor/sessions.resume)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts to the id-scoped resume endpoint and decodes the 200 Session response (state unchanged until SessionStart)", async () => {
    const resumedSession: Session = {
      ...validSession,
      alive: true,
      endedAt: null,
      state: "started",
    };
    fetchMock.mockResolvedValue(fakeResponse(true, resumedSession));
    const result = await resumeSession(1);
    expect(result).toEqual({ ok: true, value: resumedSession });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/1/resume", {
      method: "POST",
      credentials: "same-origin",
    });
  });
});

describe("sessions — removeSession (DELETE /api/sessions/{id}, kb:anchor/sessions.remove)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes a bare 204 with no body as success, never trying to parse a body (the removal reaches the client via sessionRemoved, not the response)", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    const result = await removeSession(1);
    expect(result).toEqual({ ok: true, value: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/1", {
      method: "DELETE",
      credentials: "same-origin",
    });
  });
});

describe("sessions — dismissEffortWarning (DELETE /api/sessions/{id}/effort-warning, plan effort REQ-9)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends DELETE to the session's effort-warning path and decodes a bare 204 as success", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    expect(await dismissEffortWarning(7)).toEqual({ ok: true, value: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/7/effort-warning", {
      method: "DELETE",
      credentials: "same-origin",
    });
  });
});

describe("sessions — createShell (POST /api/sessions/{id}/shell, kb:anchor/sessions.shell, plan plain-terminal-session REQ-1)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts to the id-scoped shell endpoint with no body and decodes created:true on first spawn (D1)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { target: "muster-1-shell", n: 1, created: true, rev: 3 }),
    );
    const result = await createShell(1);
    expect(result).toEqual({
      ok: true,
      value: { target: "muster-1-shell", n: 1, created: true, rev: 3 },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/1/shell", {
      method: "POST",
      credentials: "same-origin",
    });
  });

  it("decodes created:false when the shell already exists (D2 — idempotent, same wire shape)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { target: "muster-1-shell-2", n: 2, created: false, rev: 3 }),
    );
    const result = await createShell(1);
    expect(result).toEqual({
      ok: true,
      value: { target: "muster-1-shell-2", n: 2, created: false, rev: 3 },
    });
  });

  it("falls back to a generic error when the success body is missing target", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { created: true, rev: 3 }));
    const result = await createShell(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when the success body is missing n (the terminal number)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { target: "muster-1-shell", created: true, rev: 3 }),
    );
    const result = await createShell(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when n is not a number", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { target: "muster-1-shell", n: "1", created: true, rev: 3 }),
    );
    const result = await createShell(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when the success body is missing created", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { target: "muster-1-shell", n: 1, rev: 3 }));
    const result = await createShell(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when created is not a boolean (e.g. a stray string)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { target: "muster-1-shell", n: 1, created: "true", rev: 3 }),
    );
    const result = await createShell(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

describe("sessions — fetchPane (GET /api/sessions/{id}/pane, kb:anchor/sessions.pane)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes a 200 pane snapshot (text + capturedAt)", async () => {
    const pane = {
      text: "$ claude\nWorking on it...",
      capturedAt: "2026-08-22T00:05:00Z",
    };
    fetchMock.mockResolvedValue(fakeResponse(true, pane));
    const result = await fetchPane(1);
    expect(result).toEqual({ ok: true, value: pane });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/1/pane", {
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("preserves an empty-string pane text verbatim rather than treating it as missing", async () => {
    const pane = { text: "", capturedAt: "2026-08-22T00:05:00Z" };
    fetchMock.mockResolvedValue(fakeResponse(true, pane));
    const result = await fetchPane(1);
    expect(result).toEqual({ ok: true, value: pane });
  });

  it("rejects a success body missing capturedAt", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { text: "hello" }));
    const result = await fetchPane(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

function jsonCall(method: string, body: unknown) {
  return expect.objectContaining({
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("sessions — putSessionOrder (PUT /api/sessions/order, kb:anchor/sessions.order)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(fakeStatusResponse(204));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("without a groupId sends only ids and pinnedCount, leaving membership untouched (the pre-groups call)", async () => {
    expect(await putSessionOrder([4, 9, 2], 1)).toEqual({
      ok: true,
      value: null,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/order",
      jsonCall("PUT", { ids: [4, 9, 2], pinnedCount: 1 }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
    expect("groupId" in body).toBe(false);
  });

  it("with a group id sends it, so the dragged card joins that section as the order applies", async () => {
    await putSessionOrder([4, 9, 2], 1, 3);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/order",
      jsonCall("PUT", { ids: [4, 9, 2], pinnedCount: 1, groupId: 3 }),
    );
  });

  it("with null sends groupId:null, which moves the cards to Ungrouped — not the same as omitting it", async () => {
    await putSessionOrder([4, 9], 0, null);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/order",
      jsonCall("PUT", { ids: [4, 9], pinnedCount: 0, groupId: null }),
    );
  });
});

describe("sessions — putSessionsGroup (PUT /api/sessions/group, kb:anchor/sessions.group)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the ids and the target group and treats 204 as success", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    expect(await putSessionsGroup([4, 9], 3)).toEqual({
      ok: true,
      value: null,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/group",
      jsonCall("PUT", { ids: [4, 9], groupId: 3 }),
    );
  });

  it("sends groupId:null for Ungrouped; the key is required, so it is never omitted", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    await putSessionsGroup([4], null);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/group",
      jsonCall("PUT", { ids: [4], groupId: null }),
    );
  });
});

describe.each([true, false])(
  "sessions — setSessionUnread (PUT /api/sessions/{id}/unread, kb:anchor/sessions.unread), unread=%s",
  (unread) => {
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("sends the flag for that id and treats 204 as success", async () => {
      fetchMock.mockResolvedValue(fakeStatusResponse(204));
      expect(await setSessionUnread(7, unread)).toEqual({
        ok: true,
        value: null,
      });
      expect(fetchMock).toHaveBeenCalledWith("/api/sessions/7/unread", jsonCall("PUT", { unread }));
    });
  },
);

// kb:anchor/sessions.end-many and kb:anchor/sessions.remove-many share one request and report shape.
describe.each([
  ["endSessions", endSessions, "/api/sessions/end"],
  ["removeSessions", removeSessions, "/api/sessions/remove"],
] as const)("sessions — %s (POST %s)", (_name, call, url) => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the ids as one request and decodes the per-id report", async () => {
    const report = { done: [4], skipped: [9], failed: [2] };
    fetchMock.mockResolvedValue(fakeResponse(true, report));
    expect(await call([4, 9, 2])).toEqual({ ok: true, value: report });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(url, jsonCall("POST", { ids: [4, 9, 2] }));
  });

  it("a report with a skipped or failed id is still a success: the caller reports it, not the transport", async () => {
    const report = { done: [], skipped: [4], failed: [9] };
    fetchMock.mockResolvedValue(fakeResponse(true, report));
    expect(await call([4, 9])).toEqual({ ok: true, value: report });
  });

  it("falls back to a generic error when the 200 body is not a report", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { done: [1] }));
    const result = await call([1]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

describe("sessions — putNote (PUT /api/sessions/{id}/note, kb:anchor/sessions.note)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the whole text verbatim under `note` and decodes 204 as success", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    const text = "  ## Where I am\n\n  untrimmed  ";
    expect(await putNote(7, text)).toEqual({ ok: true, value: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/7/note", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ note: text }),
    });
  });

  it("sends an empty string as an empty string (the daemon decides it is no note)", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    await putNote(1, "");
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({
      note: "",
    });
  });

  it.each([
    ["keepalive set", { keepalive: true }, true],
    ["keepalive false", { keepalive: false }, false],
    ["no options", undefined, false],
  ])("%s -> keepalive on the request is %s", async (_label, options, expected) => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    await putNote(1, "x", options);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect("keepalive" in init).toBe(expected);
    if (expected) expect(init.keepalive).toBe(true);
  });
});

describe("sessions — restartSessions (POST /api/sessions/restart)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the ids as one request and decodes the four-list report", async () => {
    const report = { done: [4], queued: [9], skipped: [12], failed: [] };
    fetchMock.mockResolvedValue(fakeResponse(true, report));
    expect(await restartSessions([4, 9, 12])).toEqual({
      ok: true,
      value: report,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/restart",
      jsonCall("POST", { ids: [4, 9, 12] }),
    );
  });

  it("falls back to a generic error when the 200 body has no queued list", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { done: [1], skipped: [], failed: [] }));
    const result = await restartSessions([1]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

describe("sessions — terminals (kb:anchor/sessions.shell): createTerminal, renameTerminal, closeTerminal", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("createTerminal posts to the shells endpoint and decodes target, n and name", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { target: "muster-1-shell-2", n: 2, name: "shell 2", rev: 6 }),
    );
    expect(await createTerminal(1)).toEqual({
      ok: true,
      value: { target: "muster-1-shell-2", n: 2, name: "shell 2", rev: 6 },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/1/shells", {
      method: "POST",
      credentials: "same-origin",
    });
  });

  it.each([
    ["missing n", { target: "t", name: "shell 2", rev: 6 }],
    ["missing name", { target: "t", n: 2, rev: 6 }],
    ["missing target", { n: 2, name: "shell 2", rev: 6 }],
    ["n a string", { target: "t", n: "2", name: "shell 2", rev: 6 }],
    ["missing rev", { target: "t", n: 2, name: "shell 2" }],
    ["rev a string", { target: "t", n: 2, name: "shell 2", rev: "6" }],
    ["rev negative", { target: "t", n: 2, name: "shell 2", rev: -1 }],
    ["not an object", "ok"],
  ])("createTerminal falls back to a generic error on a body with %s", async (_label, body) => {
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    const result = await createTerminal(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("renameTerminal puts the name as JSON to the terminal's name endpoint and decodes 200", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { n: 2, name: "build", rev: 8 }));
    expect(await renameTerminal(7, 2, "build")).toEqual({
      ok: true,
      value: { rev: 8 },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/7/shells/2/name", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ name: "build" }),
    });
  });

  it("renameTerminal sends an empty name as an empty string (restores the default)", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(200));
    await renameTerminal(1, 1, "");
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({
      name: "",
    });
  });

  it("closeTerminal deletes the terminal's endpoint and decodes 200 {rev}", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { rev: 8 }));
    expect(await closeTerminal(7, 3)).toEqual({ ok: true, value: { rev: 8 } });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/7/shells/3", {
      method: "DELETE",
      credentials: "same-origin",
    });
  });

  it.each([
    ["rename", () => renameTerminal(7, 2, "x")],
    ["close", () => closeTerminal(7, 2)],
  ])(
    "%s falls back to a generic error on a success body with no valid rev",
    async (_label, call) => {
      for (const body of [{}, { rev: "8" }, { rev: -1 }, null]) {
        fetchMock.mockResolvedValue(fakeResponse(true, body));
        const result = await call();
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error.code).toBe("unknown_error");
      }
    },
  );
});
