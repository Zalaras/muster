import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestEmpty, requestFormData, requestJson, requestText, type ApiResult } from "./http";
import {
  deleteDiffComment,
  fetchDiff,
  fetchDiffReview,
  fetchDiffSummary,
  postDiffTicks,
  putDiffComment,
} from "./diff";
import { ensureGlobalShell } from "./globalshell";
import { createGroup, deleteGroup, putAllCollapsed, putGroupsOrder, updateGroup } from "./groups";
import { captureIssueSnapshot, fileIssue } from "./issue";
import {
  browse,
  checkModels,
  fetchPastSessions,
  fetchRepos,
  launchSession,
  resumeFromList,
} from "./launch";
import { postNotifyTest, putPresence } from "./notify";
import { openPath } from "./openpath";
import { putPrefs } from "./prefs";
import { fetchReaderFile, fetchReaderListing } from "./reader";
import {
  closeTerminal,
  createShell,
  createTerminal,
  dismissEffortWarning,
  endSession,
  endSessions,
  fetchPane,
  pinSession,
  putNote,
  putSessionOrder,
  putSessionsGroup,
  putTitle,
  removeSession,
  removeSessions,
  renameTerminal,
  restartSessions,
  resumeSession,
  setSessionUnread,
} from "./sessions";
import { locateDroppedFile } from "./terminal";
import { applyUpdate, checkForUpdate, fetchRestartImpact } from "./update";
import { refreshUsage } from "./usage";

// `http.ts` is the one place every `api/*.ts` wrapper sends its request and decodes the
// answer, so the decoder is tested here once, as tables: the error envelope (per helper),
// the success paths (per helper), and one row per endpoint proving it reaches the decoder
// at its own method and URL. An endpoint's own file tests only what the wrapper adds: its
// URL and body, and its parser of the success body.

const genericError = { code: "unknown_error", message: "Unexpected response from musterd." };
const networkError = { code: "network_error", message: "Could not reach musterd." };

// A response every helper can read: `ok` for `requestJson`/`requestText`/`requestFormData`,
// `status` for `requestEmpty`. `body: undefined` makes `.json()` reject, as a non-JSON body does.
function response(status: number, body?: unknown, text = ""): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () =>
      body === undefined ? Promise.reject(new Error("not json")) : Promise.resolve(body),
    text: () => Promise.resolve(text),
  } as unknown as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const parseAnything = (value: unknown): unknown => value;

// Each helper called on a fixed method and URL, so a row can say what it logs.
const helpers: Array<[string, string, string, () => Promise<ApiResult<unknown>>]> = [
  ["requestJson", "POST", "/api/x", () => requestJson("POST", "/api/x", parseAnything, { a: 1 })],
  ["requestEmpty", "PUT", "/api/x", () => requestEmpty("PUT", "/api/x", 204, { a: 1 })],
  ["requestText", "GET", "/api/x", () => requestText("/api/x")],
  [
    "requestFormData",
    "POST",
    "/api/x",
    () => requestFormData("/api/x", new FormData(), parseAnything),
  ],
];

// The error envelope on a non-2xx response, decoded the same way by every helper.
const envelopeCases: Array<[string, number, unknown, unknown]> = [
  [
    "decodes the daemon's error envelope verbatim, message and all",
    409,
    { error: { code: "update_unsupported", message: "installed by Homebrew — run brew upgrade" } },
    { code: "update_unsupported", message: "installed by Homebrew — run brew upgrade" },
  ],
  [
    "keeps a paths array of strings (the 409 ambiguous locate error carries one)",
    409,
    { error: { code: "ambiguous", message: "2 identical files", paths: ["/a/x", "/b/x"] } },
    { code: "ambiguous", message: "2 identical files", paths: ["/a/x", "/b/x"] },
  ],
  [
    "ignores a non-array paths field, still decoding code/message",
    404,
    { error: { code: "not_located", message: "m", paths: "not-an-array" } },
    { code: "not_located", message: "m" },
  ],
  [
    "ignores a paths array containing a non-string element, keeping code/message",
    409,
    { error: { code: "ambiguous", message: "m", paths: ["/a", 42] } },
    { code: "ambiguous", message: "m" },
  ],
  [
    "drops fields the envelope does not define (the id on a 409 already_open)",
    409,
    { error: { code: "already_open", message: "already open in Muster", id: 7 } },
    { code: "already_open", message: "already open in Muster" },
  ],
  [
    "falls back to a generic error when the body has no error field",
    500,
    { oops: "no error field" },
    genericError,
  ],
  [
    "falls back to a generic error when the error's message is not a string",
    400,
    { error: { code: "invalid_request", message: 3 } },
    genericError,
  ],
  [
    "falls back to a generic error when the error's code is missing",
    400,
    { error: { message: "m" } },
    genericError,
  ],
  ["falls back to a generic error when the body is null", 500, null, genericError],
  ["never throws when the error body is not valid JSON at all", 500, undefined, genericError],
];

describe("http — the error envelope on a non-2xx response, per helper", () => {
  describe.each(helpers)("%s", (_helper, method, url, call) => {
    it.each(envelopeCases)("%s", async (_name, status, body, expected) => {
      fetchMock.mockResolvedValue(response(status, body));
      expect(await call()).toEqual({ ok: false, error: expected });
    });

    it("logs one line naming the method, URL, code and message on a failure", async () => {
      fetchMock.mockResolvedValue(
        response(404, { error: { code: "unknown_session", message: "gone" } }),
      );
      await call();
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(consoleError).toHaveBeenCalledWith(`${method} ${url} failed: unknown_session gone`);
    });

    it("a rejected fetch resolves to network_error, logged, instead of throwing", async () => {
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
      expect(await call()).toEqual({ ok: false, error: networkError });
      expect(consoleError).toHaveBeenCalledWith(
        `${method} ${url} failed: network_error Could not reach musterd.`,
      );
    });
  });
});

describe("http — success responses", () => {
  it.each([
    ["requestJson", () => requestJson("GET", "/api/x", parseAnything)],
    ["requestFormData", () => requestFormData("/api/x", new FormData(), parseAnything)],
  ])("%s decodes a 2xx body through the parser, logging nothing", async (_name, call) => {
    fetchMock.mockResolvedValue(response(200, { a: 1 }));
    expect(await call()).toEqual({ ok: true, value: { a: 1 } });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([
    ["requestJson", () => requestJson("GET", "/api/x", () => null)],
    ["requestFormData", () => requestFormData("/api/x", new FormData(), () => null)],
  ])("%s falls back to a generic error when the parser rejects the 2xx body", async (_n, call) => {
    fetchMock.mockResolvedValue(response(200, { not: "it" }));
    expect(await call()).toEqual({ ok: false, error: genericError });
  });

  it.each([
    ["requestJson", () => requestJson("GET", "/api/x", parseAnything)],
    ["requestFormData", () => requestFormData("/api/x", new FormData(), parseAnything)],
  ])("%s never throws when a 2xx body is not valid JSON", async (_n, call) => {
    fetchMock.mockResolvedValue(response(200));
    expect(await call()).toEqual({ ok: false, error: genericError });
  });

  it.each([202, 204])(
    "requestEmpty treats exactly its success status (%s) as success, never reading a body",
    async (status) => {
      const res = response(status);
      const json = vi.spyOn(res, "json");
      fetchMock.mockResolvedValue(res);
      expect(await requestEmpty("POST", "/api/x", status)).toEqual({ ok: true, value: null });
      expect(json).not.toHaveBeenCalled();
    },
  );

  it("requestEmpty treats any other status, 2xx included, as an error to decode", async () => {
    fetchMock.mockResolvedValue(response(200, { error: { code: "c", message: "m" } }));
    expect(await requestEmpty("PUT", "/api/x", 204)).toEqual({
      ok: false,
      error: { code: "c", message: "m" },
    });
  });

  it("requestText returns the raw 2xx text verbatim, never parsed as JSON", async () => {
    const res = response(200, undefined, "# Plan\n\nSome *markdown*.\n");
    const json = vi.spyOn(res, "json");
    fetchMock.mockResolvedValue(res);
    expect(await requestText("/api/x")).toEqual({
      ok: true,
      value: "# Plan\n\nSome *markdown*.\n",
    });
    expect(json).not.toHaveBeenCalled();
  });
});

describe("http — the request each helper sends", () => {
  it("sends a JSON body with its Content-Type and same-origin credentials", async () => {
    fetchMock.mockResolvedValue(response(200, {}));
    await requestJson("POST", "/api/x", parseAnything, { a: 1 });
    expect(fetchMock).toHaveBeenCalledWith("/api/x", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ a: 1 }),
    });
  });

  it("sends no body and no headers when there is no body", async () => {
    fetchMock.mockResolvedValue(response(204));
    await requestEmpty("DELETE", "/api/x", 204);
    expect(fetchMock).toHaveBeenCalledWith("/api/x", {
      method: "DELETE",
      credentials: "same-origin",
    });
  });

  it("sets keepalive only when asked", async () => {
    fetchMock.mockResolvedValue(response(204));
    await requestEmpty("PUT", "/api/x", 204, {}, { keepalive: true });
    await requestEmpty("PUT", "/api/x", 204, {}, { keepalive: false });
    await requestEmpty("PUT", "/api/x", 204, {});
    const inits = fetchMock.mock.calls.map((c) => c[1] as RequestInit);
    expect(inits.map((i) => i.keepalive)).toEqual([true, undefined, undefined]);
    expect(inits.map((i) => "keepalive" in i)).toEqual([true, false, false]);
  });

  it("requestFormData posts the FormData as is, leaving Content-Type to the browser", async () => {
    const form = new FormData();
    fetchMock.mockResolvedValue(response(200, {}));
    await requestFormData("/api/x", form, parseAnything);
    expect(fetchMock).toHaveBeenCalledWith("/api/x", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
  });
});

// One row per endpoint wrapper: it reaches the decoder at its own method and URL, passes
// every error code its endpoint documents through unchanged, and resolves a rejected fetch
// to network_error. `codes` lists [status, code] pairs, plus `paths` where the code has them.
type Code = [number, string] | [number, string, string[]];
type Endpoint = [string, string, string, () => Promise<ApiResult<unknown>>, Code[]];
const endpoints: Endpoint[] = [
  [
    "launchSession",
    "POST",
    "/api/sessions",
    () => launchSession({ directory: "/tmp", model: "sonnet", permissionMode: "default" }),
    [
      [400, "invalid_request"],
      [500, "launch_failed"],
      [404, "unknown_group"],
    ],
  ],
  [
    "resumeFromList",
    "POST",
    "/api/sessions",
    () => resumeFromList({ directory: "/tmp", resumeSessionId: "3f2a-abc" }),
    [
      [400, "invalid_request"],
      [404, "unknown_claude_session"],
      [409, "already_open"],
    ],
  ],
  [
    "fetchPastSessions",
    "GET",
    "/api/past-sessions?directory=%2Ftmp",
    () => fetchPastSessions("/tmp"),
    [
      [400, "invalid_request"],
      [404, "not_found"],
    ],
  ],
  ["fetchRepos", "GET", "/api/repos", () => fetchRepos(), [[401, "unauthorized"]]],
  ["browse (no path)", "GET", "/api/browse", () => browse(), [[401, "unauthorized"]]],
  [
    "browse (with path)",
    "GET",
    "/api/browse?path=%2Ftmp",
    () => browse("/tmp"),
    [
      [400, "invalid_request"],
      [404, "not_found"],
    ],
  ],
  [
    "checkModels",
    "GET",
    "/api/models?model=sonnet",
    () => checkModels(["sonnet"]),
    [
      [400, "invalid_request"],
      [401, "unauthorized"],
    ],
  ],
  [
    "putPrefs",
    "PUT",
    "/api/prefs",
    () => putPrefs({ view: "focus" }),
    [
      [400, "invalid_request"],
      [401, "unauthorized"],
    ],
  ],
  [
    "refreshUsage",
    "POST",
    "/api/usage/refresh",
    () => refreshUsage(),
    [
      [404, "not_found"],
      [401, "unauthorized"],
    ],
  ],
  [
    "endSession",
    "POST",
    "/api/sessions/1/end",
    () => endSession(1),
    [
      [404, "unknown_session"],
      [409, "not_alive"],
    ],
  ],
  [
    "resumeSession",
    "POST",
    "/api/sessions/1/resume",
    () => resumeSession(1),
    [
      [409, "not_resumable"],
      [409, "directory_missing"],
      [500, "launch_failed"],
    ],
  ],
  [
    "removeSession",
    "DELETE",
    "/api/sessions/1",
    () => removeSession(1),
    [
      [404, "unknown_session"],
      [500, "end_failed"],
    ],
  ],
  [
    "dismissEffortWarning",
    "DELETE",
    "/api/sessions/1/effort-warning",
    () => dismissEffortWarning(1),
    [[404, "unknown_session"]],
  ],
  [
    "createShell",
    "POST",
    "/api/sessions/1/shell",
    () => createShell(1),
    [
      [404, "unknown_session"],
      [409, "directory_missing"],
      [500, "shell_spawn_failed"],
    ],
  ],
  [
    "createTerminal",
    "POST",
    "/api/sessions/1/shells",
    () => createTerminal(1),
    [[500, "shell_spawn_failed"]],
  ],
  [
    "renameTerminal",
    "PUT",
    "/api/sessions/1/shells/2/name",
    () => renameTerminal(1, 2, "build"),
    [
      [400, "name_too_long"],
      [404, "no_shell"],
    ],
  ],
  [
    "closeTerminal",
    "DELETE",
    "/api/sessions/1/shells/2",
    () => closeTerminal(1, 2),
    [[404, "no_shell"]],
  ],
  [
    "fetchPane",
    "GET",
    "/api/sessions/1/pane",
    () => fetchPane(1),
    [
      [404, "unknown_session"],
      [404, "no_snapshot"],
    ],
  ],
  ["putTitle", "PUT", "/api/sessions/1/title", () => putTitle(1, "x"), [[404, "unknown_session"]]],
  [
    "putNote",
    "PUT",
    "/api/sessions/1/note",
    () => putNote(1, "x"),
    [
      [404, "unknown_session"],
      [400, "invalid_request"],
      [413, "request_too_large"],
    ],
  ],
  ["pinSession", "PUT", "/api/sessions/1/pin", () => pinSession(1, true), [[401, "unauthorized"]]],
  [
    "setSessionUnread",
    "PUT",
    "/api/sessions/1/unread",
    () => setSessionUnread(1, false),
    [[404, "unknown_session"]],
  ],
  [
    "putSessionOrder",
    "PUT",
    "/api/sessions/order",
    () => putSessionOrder([1, 2, 3], 1),
    [[400, "invalid_request"]],
  ],
  [
    "putSessionOrder (with a group)",
    "PUT",
    "/api/sessions/order",
    () => putSessionOrder([1, 2, 3], 1, 3),
    [[404, "unknown_group"]],
  ],
  [
    "putSessionsGroup",
    "PUT",
    "/api/sessions/group",
    () => putSessionsGroup([1, 2], 3),
    [
      [404, "unknown_group"],
      [400, "invalid_request"],
    ],
  ],
  ["endSessions", "POST", "/api/sessions/end", () => endSessions([1]), [[400, "invalid_request"]]],
  [
    "removeSessions",
    "POST",
    "/api/sessions/remove",
    () => removeSessions([1]),
    [[400, "invalid_request"]],
  ],
  [
    "restartSessions",
    "POST",
    "/api/sessions/restart",
    () => restartSessions([1]),
    [[400, "invalid_request"]],
  ],
  [
    "createGroup",
    "POST",
    "/api/groups",
    () => createGroup("PR reviews", [1]),
    [
      [400, "invalid_request"],
      [404, "unknown_session"],
    ],
  ],
  [
    "updateGroup",
    "PUT",
    "/api/groups/3",
    () => updateGroup(3, { collapsed: true }),
    [
      [404, "unknown_group"],
      [400, "invalid_request"],
    ],
  ],
  [
    "putGroupsOrder",
    "PUT",
    "/api/groups/order",
    () => putGroupsOrder([3, 0]),
    [[400, "invalid_request"]],
  ],
  [
    "putAllCollapsed",
    "PUT",
    "/api/groups/collapsed",
    () => putAllCollapsed(true),
    [[400, "invalid_request"]],
  ],
  [
    "deleteGroup",
    "DELETE",
    "/api/groups/3",
    () => deleteGroup(3, { sessions: "ungroup" }),
    [
      [404, "unknown_group"],
      [400, "invalid_request"],
    ],
  ],
  [
    "captureIssueSnapshot",
    "POST",
    "/api/issue/captures",
    () => captureIssueSnapshot(1),
    [
      [400, "invalid_request"],
      [404, "unknown_session"],
      [404, "not_found"],
      [401, "unauthorized"],
    ],
  ],
  [
    "fileIssue",
    "POST",
    "/api/issues",
    () => fileIssue({ captureId: "abc123", title: "T", note: "" }),
    [
      [400, "invalid_request"],
      [404, "not_found"],
      [409, "capture_expired"],
      [502, "issue_auth_failed"],
      [502, "issue_post_failed"],
    ],
  ],
  [
    "locateDroppedFile",
    "POST",
    "/api/sessions/1/locate",
    () => locateDroppedFile(1, new File(["x"], "x.txt")),
    [
      [404, "not_located"],
      [409, "ambiguous", ["/Users/bob/a/dup.png", "/Users/bob/b/dup.png"]],
      [413, "too_large"],
      [400, "invalid_request"],
      [404, "unknown_session"],
      [500, "internal_error"],
    ],
  ],
  [
    "applyUpdate",
    "POST",
    "/api/update/apply",
    () => applyUpdate(false),
    [
      [404, "not_found"],
      [409, "update_unsupported"],
      [409, "nothing_to_apply"],
      [409, "shutting_down"],
      [401, "unauthorized"],
    ],
  ],
  ["checkForUpdate", "POST", "/api/update/check", () => checkForUpdate(), [[404, "not_found"]]],
  [
    "fetchRestartImpact",
    "GET",
    "/api/update/restart-impact",
    () => fetchRestartImpact(),
    [[401, "unauthorized"]],
  ],
  [
    "fetchReaderListing",
    "GET",
    "/api/sessions/1/reader",
    () => fetchReaderListing(1),
    [
      [409, "directory_missing"],
      [404, "unknown_session"],
    ],
  ],
  [
    "fetchReaderFile",
    "GET",
    "/api/sessions/1/reader/file?path=%2Ftmp%2Fx.md",
    () => fetchReaderFile(1, "/tmp/x.md"),
    [
      [400, "invalid_request"],
      [404, "not_found"],
      [413, "too_large"],
    ],
  ],
  [
    "fetchDiffSummary",
    "GET",
    "/api/sessions/1/diff/summary",
    () => fetchDiffSummary(1),
    [[500, "diff_failed"]],
  ],
  [
    "fetchDiff",
    "GET",
    "/api/sessions/1/diff?scope=branch",
    () => fetchDiff(1, "branch"),
    [[500, "diff_failed"]],
  ],
  [
    "fetchDiffReview",
    "GET",
    "/api/sessions/1/diff/review",
    () => fetchDiffReview(1),
    [[404, "unknown_session"]],
  ],
  [
    "putDiffComment",
    "PUT",
    "/api/sessions/1/diff/comments/c-1",
    () =>
      putDiffComment(1, "c-1", {
        path: "a.go",
        start: { side: "new", line: 1 },
        end: { side: "new", line: 1 },
        quote: ["x"],
        body: "why",
        resolved: false,
      }),
    [[413, "request_too_large"]],
  ],
  [
    "deleteDiffComment",
    "DELETE",
    "/api/sessions/1/diff/comments/c-1",
    () => deleteDiffComment(1, "c-1"),
    [[413, "request_too_large"]],
  ],
  [
    "postDiffTicks",
    "POST",
    "/api/sessions/1/diff/ticks",
    () => postDiffTicks(1, ["a"], []),
    [[413, "request_too_large"]],
  ],
  [
    "ensureGlobalShell",
    "POST",
    "/api/global-shell",
    () => ensureGlobalShell(),
    [
      [409, "directory_missing"],
      [500, "shell_spawn_failed"],
    ],
  ],
  [
    "openPath",
    "POST",
    "/api/open-path",
    () => openPath("/x"),
    [
      [400, "bad_request"],
      [404, "not_found"],
      [500, "open_failed"],
    ],
  ],
  [
    "putPresence",
    "PUT",
    "/api/notify/presence",
    () => putPresence({ tab: "t", visible: true, focused: true, permission: "granted" } as never),
    [[400, "invalid_request"]],
  ],
  [
    "postNotifyTest",
    "POST",
    "/api/notify/test",
    () => postNotifyTest("t"),
    [[400, "invalid_request"]],
  ],
];

describe("http — every endpoint wrapper routes through the shared decoder", () => {
  it.each(endpoints)(
    "%s: %s %s passes each documented error through and resolves a rejected fetch to network_error",
    async (_name, method, url, call, codes) => {
      for (const [status, code, paths] of codes) {
        const message = `${code} message`;
        const error = paths ? { code, message, paths } : { code, message };
        fetchMock.mockResolvedValueOnce(response(status, { error }));
        expect(await call(), code).toEqual({ ok: false, error });
      }
      const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).toBe(url);
      expect(init.method).toBe(method);

      fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      expect(await call()).toEqual({ ok: false, error: networkError });
    },
  );
});
