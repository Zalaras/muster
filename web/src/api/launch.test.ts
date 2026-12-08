import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "../protocol/session";
import {
  browse,
  checkModels,
  fetchPastSessions,
  fetchRepos,
  launchSession,
  resumeFromList,
  type LaunchRequest,
  type PastSession,
} from "./launch";
import { fakeResponse, fakeResponseThatThrows } from "./testfakes";
import { makeSession } from "../sessions/testfixtures";

const validSession: Session = makeSession({
  id: 1,
  title: null,
  state: "started",
  directory: "/Users/bob/code/muster",
  firstLaunchHere: true,
  railPos: 0,
});

describe("launch — launchSession (POST /api/sessions)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the launch request and decodes a 201 Session response (REQ-1/REQ-2)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validSession));
    const result = await launchSession({
      directory: "/Users/bob/code/muster",
      model: "sonnet",
      permissionMode: "default",
    });
    expect(result).toEqual({ ok: true, value: validSession });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          directory: "/Users/bob/code/muster",
          model: "sonnet",
          permissionMode: "default",
        }),
      }),
    );
  });

  it("decodes a 400 invalid_request error envelope (Protocol Contract)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: { code: "invalid_request", message: "model must not be empty" },
      }),
    );
    const result = await launchSession({ directory: "/tmp", model: "", permissionMode: "default" });
    expect(result).toEqual({
      ok: false,
      error: { code: "invalid_request", message: "model must not be empty" },
    });
  });

  it("decodes a 500 launch_failed error envelope naming the settings file (Protocol Contract)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: { code: "launch_failed", message: "settings.local.json is not valid JSON" },
      }),
    );
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "default",
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "launch_failed", message: "settings.local.json is not valid JSON" },
    });
  });

  it("falls back to a generic error when the success body is not a valid Session", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { not: "a session" }));
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "default",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when the error body doesn't match the error envelope shape", async () => {
    fetchMock.mockResolvedValue(fakeResponse(false, { oops: "no error field" }));
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "default",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("never throws when the response body isn't valid JSON at all", async () => {
    fetchMock.mockResolvedValue(fakeResponseThatThrows());
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "default",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("omits the title field entirely rather than sending an empty string when the caller doesn't supply one", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validSession));
    await launchSession({ directory: "/tmp", model: "sonnet", permissionMode: "plan" });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "plan",
    });
  });

  // "auto" is the new fourth permissionMode value —
  // serialises on the request and decodes back off the seeded Session the same as the
  // three pre-existing values above.
  it("serialises permissionMode: 'auto' on the request body (REQ-2)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validSession));
    await launchSession({ directory: "/tmp", model: "sonnet", permissionMode: "auto" });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "auto",
    });
  });

  it("decodes a 201 Session whose permissionMode was seeded 'auto' (REQ-2/D3)", async () => {
    const autoSeeded: Session = {
      ...validSession,
      permissionMode: { value: "auto", source: "seed" },
    };
    fetchMock.mockResolvedValue(fakeResponse(true, autoSeeded));
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "auto",
    });
    expect(result).toEqual({ ok: true, value: autoSeeded });
  });

  it("decodes the 400 invalid_request naming all five accepted values for an unknown permissionMode (D4)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: {
          code: "invalid_request",
          message:
            "permissionMode must be one of default, plan, acceptEdits, auto, bypassPermissions",
        },
      }),
    );
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      // dontAsk stays refused (deliberately unoffered) even though bypassPermissions
      // joined the accepted set — an actually-unrecognised value still needs one.
      permissionMode: "dontAsk" as never,
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "invalid_request",
        message:
          "permissionMode must be one of default, plan, acceptEdits, auto, bypassPermissions",
      },
    });
  });

  // BypassPermissions is now a fifth accepted wire value, launched the same way as
  // any other mode — no special request shape.
  it("serialises permissionMode: 'bypassPermissions' on the request body and decodes it back (REQ-1)", async () => {
    const bypassSeeded: Session = {
      ...validSession,
      permissionMode: { value: "bypassPermissions", source: "seed" },
    };
    fetchMock.mockResolvedValue(fakeResponse(true, bypassSeeded));
    const result = await launchSession({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "bypassPermissions",
    });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({
      directory: "/tmp",
      model: "sonnet",
      permissionMode: "bypassPermissions",
    });
    expect(result).toEqual({ ok: true, value: bypassSeeded });
  });
});

describe("launch — fetchRepos (GET /api/repos)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes a repo list including the nullable per-directory launch defaults (REQ-5)", async () => {
    const repos = [
      {
        id: 1,
        path: "/Users/bob/code/muster",
        name: "muster",
        isGit: true,
        branch: "main",
        pinned: false,
        lastLaunchedAt: "2026-08-22T00:00:00Z",
        launchCount: 3,
        lastModel: "opus",
        lastPermissionMode: "acceptEdits",
        lastEffort: "high",
        lastPlugin: true,
      },
      {
        id: 2,
        path: "/Users/bob/code/fresh",
        name: "fresh",
        isGit: false,
        branch: null,
        pinned: false,
        lastLaunchedAt: "2026-08-22T00:00:00Z",
        launchCount: 0,
        lastModel: null,
        lastPermissionMode: null,
        lastEffort: null,
        lastPlugin: null,
      },
    ];
    fetchMock.mockResolvedValue(fakeResponse(true, repos));
    const result = await fetchRepos();
    expect(result).toEqual({ ok: true, value: repos });
  });

  it("requests with same-origin credentials", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, []));
    await fetchRepos();
    expect(fetchMock).toHaveBeenCalledWith("/api/repos", {
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("rejects the whole list when one repo entry is malformed", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, [
        {
          id: 1,
          path: "/x",
          name: "x",
          isGit: true,
          branch: null,
          pinned: false,
          lastLaunchedAt: "t",
          launchCount: "oops",
          lastModel: null,
          lastPermissionMode: null,
          lastEffort: null,
        },
      ]),
    );
    const result = await fetchRepos();
    expect(result.ok).toBe(false);
  });

  // LastPermissionMode is an open string (last-known,
  // never authoritative per api/launch.ts's Repo doc) — "auto" round-trips exactly like
  // the three pre-existing values, with no enum check to update.
  it("decodes lastPermissionMode: 'auto' (REQ-4)", async () => {
    const repos = [
      {
        id: 3,
        path: "/Users/bob/code/auto-repo",
        name: "auto-repo",
        isGit: true,
        branch: "main",
        pinned: false,
        lastLaunchedAt: "2026-08-22T00:00:00Z",
        launchCount: 1,
        lastModel: "sonnet",
        lastPermissionMode: "auto",
        lastEffort: null,
        lastPlugin: null,
      },
    ];
    fetchMock.mockResolvedValue(fakeResponse(true, repos));
    const result = await fetchRepos();
    expect(result).toEqual({ ok: true, value: repos });
  });
});

// `lastEffort` is a required nullable string on every repo (the daemon
// always sends the key); it stays an open string like lastModel.
describe("launch — fetchRepos lastEffort (plan effort)", () => {
  const repo = {
    id: 1,
    path: "/x",
    name: "x",
    isGit: true,
    branch: null,
    pinned: false,
    lastLaunchedAt: "t",
    launchCount: 1,
    lastModel: null,
    lastPermissionMode: null,
    lastPlugin: null,
  };

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["high", "max", null, "someFutureLevel"])("decodes lastEffort %p", async (lastEffort) => {
    vi.mocked(fetch).mockResolvedValue(fakeResponse(true, [{ ...repo, lastEffort }]));
    expect(await fetchRepos()).toEqual({ ok: true, value: [{ ...repo, lastEffort }] });
  });

  it.each([
    ["missing", undefined],
    ["a number", 3],
    ["an object", { level: "high" }],
  ])("rejects the list when lastEffort is %s", async (_label, lastEffort) => {
    vi.mocked(fetch).mockResolvedValue(fakeResponse(true, [{ ...repo, lastEffort }]));
    expect((await fetchRepos()).ok).toBe(false);
  });
});

describe("launch — browse (GET /api/browse)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests the bare endpoint when no path is given (daemon defaults to the home directory)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { path: "/Users/bob", parent: "/Users", dirs: [] }),
    );
    await browse();
    expect(fetchMock).toHaveBeenCalledWith("/api/browse", {
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("URL-encodes the path query parameter", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { path: "/Users/bob/my code", parent: "/Users/bob", dirs: [] }),
    );
    await browse("/Users/bob/my code");
    expect(fetchMock).toHaveBeenCalledWith("/api/browse?path=%2FUsers%2Fbob%2Fmy%20code", {
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("decodes dirs with isGit markers and a null parent at filesystem root", async () => {
    const result0 = {
      path: "/",
      parent: null,
      dirs: [{ name: "Users", path: "/Users", isGit: false }],
    };
    fetchMock.mockResolvedValue(fakeResponse(true, result0));
    const result = await browse("/");
    expect(result).toEqual({ ok: true, value: result0 });
  });

  it("decodes a 400 invalid_request for a relative path", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, { error: { code: "invalid_request", message: "path must be absolute" } }),
    );
    const result = await browse("relative/path");
    expect(result).toEqual({
      ok: false,
      error: { code: "invalid_request", message: "path must be absolute" },
    });
  });

  it("decodes a 404 not_found for a missing/unreadable directory", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, { error: { code: "not_found", message: "no such directory" } }),
    );
    const result = await browse("/does/not/exist");
    expect(result).toEqual({
      ok: false,
      error: { code: "not_found", message: "no such directory" },
    });
  });
});

describe("launch — checkModels (GET /api/models, plan maintainability-regressions REQ-1)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends one repeated model= query parameter per requested model, in order", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { models: [] }));
    await checkModels(["sonnet", "opus", "haiku", "fable"]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/models?model=sonnet&model=opus&model=haiku&model=fable",
      {
        method: "GET",
        credentials: "same-origin",
      },
    );
  });

  it("URL-encodes a custom model value", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { models: [] }));
    await checkModels(["my model"]);
    expect(fetchMock).toHaveBeenCalledWith("/api/models?model=my+model", {
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("decodes a 200 with one entry per verdict kind, message present only on unrecognized", async () => {
    const models = [
      { model: "sonnet", verdict: "recognized" as const },
      {
        model: "fable",
        verdict: "unrecognized" as const,
        message:
          'Claude Code doesn\'t recognise the model "fable" — update Claude Code, or pick another model',
      },
      { model: "opus", verdict: "unchecked" as const },
    ];
    fetchMock.mockResolvedValue(fakeResponse(true, { models }));
    const result = await checkModels(["sonnet", "fable", "opus"]);
    expect(result).toEqual({ ok: true, value: models });
  });

  it("decodes an empty models array as a valid, distinct empty result", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { models: [] }));
    const result = await checkModels(["sonnet"]);
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("rejects an unrecognized verdict with no message", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { models: [{ model: "fable", verdict: "unrecognized" }] }),
    );
    const result = await checkModels(["fable"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects an unrecognized verdict whose message is not a string", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        models: [{ model: "fable", verdict: "unrecognized", message: 42 }],
      }),
    );
    const result = await checkModels(["fable"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("ignores a message field on a recognized verdict rather than rejecting it", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        models: [{ model: "sonnet", verdict: "recognized", message: "unexpected" }],
      }),
    );
    const result = await checkModels(["sonnet"]);
    expect(result).toEqual({ ok: true, value: [{ model: "sonnet", verdict: "recognized" }] });
  });

  it("rejects a non-string model field", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { models: [{ model: 7, verdict: "recognized" }] }),
    );
    const result = await checkModels(["sonnet"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a non-array models field", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { models: "sonnet" }));
    const result = await checkModels(["sonnet"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a body with no models key", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, {}));
    const result = await checkModels(["sonnet"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a non-record top-level value (null, array, or bare string)", async () => {
    for (const body of [null, ["sonnet"], "sonnet"]) {
      fetchMock.mockResolvedValue(fakeResponse(true, body));
      const result = await checkModels(["sonnet"]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("unknown_error");
    }
  });

  it("rejects the whole list when one element among several is malformed (all-or-nothing)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        models: [
          { model: "sonnet", verdict: "recognized" },
          { model: "opus", verdict: "nope" },
        ],
      }),
    );
    const result = await checkModels(["sonnet", "opus"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("decodes a 400 invalid_request (D6 shape: no parameter / too many / empty value)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: {
          code: "invalid_request",
          message: "model must be given 1 to 8 times, each non-empty",
        },
      }),
    );
    const result = await checkModels(["sonnet"]);
    expect(result).toEqual({
      ok: false,
      error: {
        code: "invalid_request",
        message: "model must be given 1 to 8 times, each non-empty",
      },
    });
  });

  it("decodes a 401 unauthorized without the UI cookie", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, { error: { code: "unauthorized", message: "no session cookie" } }),
    );
    const result = await checkModels(["sonnet"]);
    expect(result).toEqual({
      ok: false,
      error: { code: "unauthorized", message: "no session cookie" },
    });
  });

  it("falls back to a generic error when the success body doesn't match the verdict shape (REQ-10 fail path)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { models: [{ model: "sonnet", verdict: "maybe" }] }),
    );
    const result = await checkModels(["sonnet"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("never throws when the daemon is unreachable (REQ-10 — a failed request marks nothing)", async () => {
    fetchMock.mockRejectedValue(new Error("connection refused"));
    const result = await checkModels(["sonnet"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("network_error");
  });
});

describe("launch — fetchPastSessions (GET /api/past-sessions, kb:anchor/pastsessions.list)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const fullSession: PastSession = {
    claudeSessionId: "3f2a-abc",
    title: "fix the thing",
    lastPrompt: "run the tests",
    lastActiveAt: "2026-09-27T00:00:00Z",
    permissionMode: "acceptEdits",
    openSessionId: 7,
    plugin: true,
  };

  it("URL-encodes the directory query parameter", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: [], truncated: false }));
    await fetchPastSessions("/Users/bob/code/my project");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/past-sessions?directory=%2FUsers%2Fbob%2Fcode%2Fmy%20project",
      { method: "GET", credentials: "same-origin" },
    );
  });

  it("decodes a fully-populated session list, newest first as the wire sends it", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: [fullSession], truncated: false }));
    const result = await fetchPastSessions("/Users/bob/code/muster");
    expect(result).toEqual({ ok: true, value: { sessions: [fullSession], truncated: false } });
  });

  // A directory Claude Code has never run in, and the measured absences a not-yet-bound
  // or untitled/unrecorded session sends — every nullable field null at once, not just
  // one at a time, and this must decode to a real (if blank) session, never be rejected.
  it("decodes a session with every nullable field null (no title, no prompt, no recorded mode, not open elsewhere)", async () => {
    const bare: PastSession = {
      claudeSessionId: "3f2a-abc",
      title: null,
      lastPrompt: null,
      lastActiveAt: "2026-09-27T00:00:00Z",
      permissionMode: null,
      openSessionId: null,
      plugin: null,
    };
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: [bare], truncated: false }));
    const result = await fetchPastSessions("/Users/bob/code/muster");
    expect(result).toEqual({ ok: true, value: { sessions: [bare], truncated: false } });
  });

  it("decodes an empty list for a directory Claude Code has never run in", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: [], truncated: false }));
    const result = await fetchPastSessions("/Users/bob/code/never-run");
    expect(result).toEqual({ ok: true, value: { sessions: [], truncated: false } });
  });

  it("decodes truncated: true", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: [fullSession], truncated: true }));
    const result = await fetchPastSessions("/Users/bob/code/muster");
    expect(result).toEqual({ ok: true, value: { sessions: [fullSession], truncated: true } });
  });

  it("rejects a body with no sessions key", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { truncated: false }));
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a non-array sessions field", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: "nope", truncated: false }));
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a non-boolean truncated field", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { sessions: [], truncated: "false" }));
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects the whole list when one element among several is malformed (all-or-nothing)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        sessions: [fullSession, { claudeSessionId: "missing-fields" }],
        truncated: false,
      }),
    );
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a session element missing claudeSessionId", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        sessions: [{ ...fullSession, claudeSessionId: undefined }],
        truncated: false,
      }),
    );
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a non-record top-level value (null, array, or bare string)", async () => {
    for (const body of [null, [], "sessions"]) {
      fetchMock.mockResolvedValue(fakeResponse(true, body));
      const result = await fetchPastSessions("/tmp");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("unknown_error");
    }
  });

  it("decodes a 400 invalid_request for a non-absolute directory", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: { code: "invalid_request", message: "directory must be an absolute path" },
      }),
    );
    const result = await fetchPastSessions("relative/path");
    expect(result).toEqual({
      ok: false,
      error: { code: "invalid_request", message: "directory must be an absolute path" },
    });
  });

  it("decodes a 404 not_found for a directory that doesn't exist", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: { code: "not_found", message: "directory does not exist or is not a directory" },
      }),
    );
    const result = await fetchPastSessions("/tmp/does-not-exist");
    expect(result).toEqual({
      ok: false,
      error: { code: "not_found", message: "directory does not exist or is not a directory" },
    });
  });

  it("never throws when the daemon is unreachable", async () => {
    fetchMock.mockRejectedValue(new Error("connection refused"));
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("network_error");
  });

  it("never throws when the response body isn't valid JSON at all", async () => {
    fetchMock.mockResolvedValue(fakeResponseThatThrows());
    const result = await fetchPastSessions("/tmp");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

describe("launch — resumeFromList (POST /api/sessions with resumeSessionId, kb:anchor/sessions.create)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts only directory and resumeSessionId — no title/model/permissionMode", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validSession));
    await resumeFromList({ directory: "/Users/bob/code/muster", resumeSessionId: "3f2a-abc" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          directory: "/Users/bob/code/muster",
          resumeSessionId: "3f2a-abc",
        }),
      }),
    );
  });

  // Protocol Contract (kb:adr/launch-resume-display-name-falls-back-to-id): a
  // resume-from-list response's model.displayName carries the transcript's model id
  // until the status line confirms the display name, the same non-null string every
  // launch's response carries — never null. permissionMode is seeded (not
  // hook-sourced), and claudeSessionId stays null until SessionStart{source:"resume"}
  // binds it.
  it("decodes a 201 seeded Session — displayName falls back to the model id, permissionMode source 'seed', claudeSessionId still null", async () => {
    const seeded: Session = {
      ...validSession,
      title: "fix the thing",
      model: { id: "claude-opus-4-1-20250805", displayName: "claude-opus-4-1-20250805" },
      permissionMode: { value: "plan", source: "seed" },
      claudeSessionId: null,
      firstLaunchHere: false,
    };
    fetchMock.mockResolvedValue(fakeResponse(true, seeded));
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "3f2a-abc",
    });
    expect(result).toEqual({ ok: true, value: seeded });
  });

  it("decodes a 400 invalid_request when resumeSessionId is combined with title/model/permissionMode", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: {
          code: "invalid_request",
          message: "resumeSessionId cannot be combined with title, model or permissionMode",
        },
      }),
    );
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "3f2a-abc",
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "invalid_request",
        message: "resumeSessionId cannot be combined with title, model or permissionMode",
      },
    });
  });

  it("decodes a 400 invalid_request for an empty resumeSessionId", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: { code: "invalid_request", message: "resumeSessionId must not be empty" },
      }),
    );
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "",
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "invalid_request", message: "resumeSessionId must not be empty" },
    });
  });

  it("decodes a 404 unknown_claude_session for a transcript deleted between list and POST (edge case 7)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: {
          code: "unknown_claude_session",
          message: "no Claude Code session with that id in this directory",
        },
      }),
    );
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "gone",
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "unknown_claude_session",
        message: "no Claude Code session with that id in this directory",
      },
    });
  });

  it("decodes a 409 already_open for a session already bound to an alive Muster row (REQ-12)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(false, {
        error: {
          code: "already_open",
          message: "that Claude Code session is already open in Muster",
          id: 7,
        },
      }),
    );
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "already-open",
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "already_open",
        message: "that Claude Code session is already open in Muster",
      },
    });
  });

  it("falls back to a generic error when the success body is not a valid Session", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { not: "a session" }));
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "3f2a-abc",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("never throws when the daemon is unreachable", async () => {
    fetchMock.mockRejectedValue(new Error("connection refused"));
    const result = await resumeFromList({
      directory: "/Users/bob/code/muster",
      resumeSessionId: "3f2a-abc",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("network_error");
  });
});

// kb:anchor/sessions.create's `groupId` / `newGroup` (plan groups): valid on both request forms, and the
// new session's own `groupId` comes back on the 201 Session.
describe("launch — the Group fields on both POST /api/sessions forms (plan groups, REQ-11)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const launch: LaunchRequest = {
    directory: "/Users/bob/code/muster",
    model: "sonnet",
    permissionMode: "default",
  };
  const resume = { directory: "/Users/bob/code/muster", resumeSessionId: "3f2a-abc" };

  function sentBody(): Record<string, unknown> {
    return JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
  }

  it("a launch with no group sends neither key", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validSession));
    await launchSession(launch);
    expect(sentBody()).toEqual(launch);
  });

  it("a launch into a group sends groupId and no newGroup", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { ...validSession, groupId: 3 }));
    const result = await launchSession({ ...launch, groupId: 3 });
    expect(sentBody()).toEqual({ ...launch, groupId: 3 });
    expect(result).toEqual({ ok: true, value: { ...validSession, groupId: 3 } });
  });

  it("a launch with a new group sends newGroup and no groupId, and the Session names the group it created", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { ...validSession, groupId: 7 }));
    const result = await launchSession({ ...launch, newGroup: "Hotfix" });
    expect(sentBody()).toEqual({ ...launch, newGroup: "Hotfix" });
    expect(result.ok && result.value.groupId).toBe(7);
  });

  it("a resume from the list carries the same two fields", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { ...validSession, groupId: 3 }));
    await resumeFromList({ ...resume, groupId: 3 });
    expect(sentBody()).toEqual({ ...resume, groupId: 3 });
    fetchMock.mockClear();
    fetchMock.mockResolvedValue(fakeResponse(true, { ...validSession, groupId: 7 }));
    await resumeFromList({ ...resume, newGroup: "Hotfix" });
    expect(sentBody()).toEqual({ ...resume, newGroup: "Hotfix" });
  });

  it("a resume with no group still posts only directory and resumeSessionId", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validSession));
    await resumeFromList(resume);
    expect(sentBody()).toEqual(resume);
  });

  it("decodes a 404 unknown_group (the chosen group was deleted under the open dialog)", async () => {
    const error = { code: "unknown_group", message: "unknown group" };
    fetchMock.mockResolvedValue(fakeResponse(false, { error }));
    expect(await launchSession({ ...launch, groupId: 99 })).toEqual({ ok: false, error });
  });

  it("decodes a 400 when both keys are sent", async () => {
    const error = { code: "invalid_request", message: "groupId and newGroup cannot be combined" };
    fetchMock.mockResolvedValue(fakeResponse(false, { error }));
    expect(await launchSession({ ...launch, groupId: 3, newGroup: "x" })).toEqual({
      ok: false,
      error,
    });
  });

  it("rejects a 201 whose Session has no groupId, rather than rendering a card with an unknown group", async () => {
    const { groupId, ...noGroup } = validSession;
    fetchMock.mockResolvedValue(fakeResponse(true, noGroup));
    const result = await launchSession(launch);
    expect(result.ok).toBe(false);
  });
});

// The launch request carries `plugin` exactly as the caller's switch state, on both
// the New form and the Resume forms.
describe("launch — plugin on the request body (W1, REQ-11)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    vi.mocked(fetch).mockResolvedValue(fakeResponse(true, validSession));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function sentBody(): Record<string, unknown> {
    const call = vi.mocked(fetch).mock.calls[0] as unknown as [string, { body: string }];
    return JSON.parse(call[1].body) as Record<string, unknown>;
  }

  it.each([true, false])("launchSession sends plugin: %s", async (plugin) => {
    await launchSession({ directory: "/tmp", model: "sonnet", permissionMode: "plan", plugin });
    expect(sentBody()["plugin"]).toBe(plugin);
  });

  it.each([true, false])("resumeFromList sends plugin: %s", async (plugin) => {
    await resumeFromList({ directory: "/tmp", resumeSessionId: "3f2a-abc", plugin });
    expect(sentBody()).toEqual({
      directory: "/tmp",
      resumeSessionId: "3f2a-abc",
      plugin,
    });
  });
});

// lastPlugin and plugin are boolean-or-null on the wire; anything else rejects the row.
describe("launch — lastPlugin and PastSession.plugin decoding (REQ-15)", () => {
  const repo = {
    id: 1,
    path: "/x",
    name: "x",
    isGit: true,
    branch: null,
    pinned: false,
    lastLaunchedAt: "t",
    launchCount: 1,
    lastModel: null,
    lastPermissionMode: null,
    lastEffort: null,
  };
  const past = {
    claudeSessionId: "a",
    title: null,
    lastPrompt: null,
    lastActiveAt: "2026-09-27T00:00:00Z",
    permissionMode: null,
    openSessionId: null,
  };

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([true, false, null])("decodes lastPlugin %p", async (lastPlugin) => {
    vi.mocked(fetch).mockResolvedValue(fakeResponse(true, [{ ...repo, lastPlugin }]));
    expect(await fetchRepos()).toEqual({ ok: true, value: [{ ...repo, lastPlugin }] });
  });

  it.each([
    ["missing", undefined],
    ["a string", "yes"],
    ["a number", 1],
  ])("rejects the repo list when lastPlugin is %s", async (_label, lastPlugin) => {
    vi.mocked(fetch).mockResolvedValue(fakeResponse(true, [{ ...repo, lastPlugin }]));
    expect((await fetchRepos()).ok).toBe(false);
  });

  it.each([true, false, null])("decodes a past session with plugin %p", async (plugin) => {
    const body = { sessions: [{ ...past, plugin }], truncated: false };
    vi.mocked(fetch).mockResolvedValue(fakeResponse(true, body));
    expect(await fetchPastSessions("/x")).toEqual({ ok: true, value: body });
  });

  it.each([
    ["missing", undefined],
    ["a string", "yes"],
    ["a number", 1],
  ])("rejects the past-session list when plugin is %s", async (_label, plugin) => {
    vi.mocked(fetch).mockResolvedValue(
      fakeResponse(true, { sessions: [{ ...past, plugin }], truncated: false }),
    );
    expect((await fetchPastSessions("/x")).ok).toBe(false);
  });
});
