import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureIssueSnapshot, fileIssue } from "./issue";
import { fakeResponse } from "./testfakes";

const validIssueCapture = {
  captureId: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4",
  capturedAt: "2026-08-31T09:15:00Z",
  snapshot: { capturedAt: "2026-08-31T09:15:00Z", scope: "dashboard" },
  snapshotMarkdown: "## Snapshot\n\n| field | value |\n| --- | --- |\n| musterd | 0.3.1 |",
};

describe("issue — captureIssueSnapshot (POST /api/issue/captures, kb:anchor/issue.captures, plan issue-capture)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts sessionId and decodes a 201 response, renaming the wire's capturedAt to takenAt (REQ-3, api/issue.ts's seam)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validIssueCapture));
    const result = await captureIssueSnapshot(7);
    expect(result).toEqual({
      ok: true,
      value: {
        captureId: validIssueCapture.captureId,
        takenAt: validIssueCapture.capturedAt,
        snapshot: validIssueCapture.snapshot,
        snapshotMarkdown: validIssueCapture.snapshotMarkdown,
      },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/issue/captures",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: 7 }),
      }),
    );
  });

  it("sends a literal null sessionId for dashboard scope, not an omitted field (REQ-2's dashboard option)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validIssueCapture));
    await captureIssueSnapshot(null);
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({ sessionId: null });
  });

  it("falls back to a generic error when the success body is missing captureId", async () => {
    const { captureId, ...rest } = validIssueCapture;
    void captureId;
    fetchMock.mockResolvedValue(fakeResponse(true, rest));
    const result = await captureIssueSnapshot(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when snapshot is not an object (e.g. an array or a primitive)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { ...validIssueCapture, snapshot: [] }));
    const result = await captureIssueSnapshot(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("falls back to a generic error when snapshotMarkdown is missing", async () => {
    const { snapshotMarkdown, ...rest } = validIssueCapture;
    void snapshotMarkdown;
    fetchMock.mockResolvedValue(fakeResponse(true, rest));
    const result = await captureIssueSnapshot(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("preserves the snapshot object verbatim as an opaque record (this module never interprets its fields)", async () => {
    const richSnapshot = {
      capturedAt: "2026-08-31T09:15:00Z",
      scope: "session",
      session: { state: "working", context: null, model: null },
    };
    fetchMock.mockResolvedValue(
      fakeResponse(true, { ...validIssueCapture, snapshot: richSnapshot }),
    );
    const result = await captureIssueSnapshot(1);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.snapshot).toEqual(richSnapshot);
  });
});

const validFiledIssue = {
  number: 14,
  url: "https://github.com/Zalaras/muster/issues/14",
  repo: "Zalaras/muster",
};

describe("issue — fileIssue (POST /api/issues, kb:anchor/issue.create, plan issue-capture)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts captureId/title/note and decodes a 201 FiledIssue response (REQ-3, REQ-9)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validFiledIssue));
    const result = await fileIssue({
      captureId: "abc123",
      title: "Something broke",
      note: "It happened while I was typing.",
    });
    expect(result).toEqual({ ok: true, value: validFiledIssue });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/issues",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          captureId: "abc123",
          title: "Something broke",
          note: "It happened while I was typing.",
        }),
      }),
    );
  });

  it("sends the raw (untrimmed) note field — the daemon owns trimming/CRLF normalisation (web-implementation.md decision)", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, validFiledIssue));
    await fileIssue({ captureId: "abc123", title: "T", note: "  raw text\r\nwith CRLF  " });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body).note).toBe("  raw text\r\nwith CRLF  ");
  });

  it("falls back to a generic error when the success body is not a valid FiledIssue (missing/wrong-typed field)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { number: "14", url: validFiledIssue.url, repo: validFiledIssue.repo }),
    );
    const result = await fileIssue({ captureId: "abc123", title: "T", note: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});
