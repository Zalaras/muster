import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchReaderFile, fetchReaderListing } from "./reader";
import { fakeResponse, fakeTextResponse } from "./testfakes";

// (kb:anchor/sessions.reader) Decoding the reader listing,
// including the "measured absence" shapes — a session with no known plan (`plan: null`)
// and a file whose write log has no entry (`writtenAt: null`) — which must decode
// successfully rather than being rejected, per the same "no data yet" discipline as
// Session.context.
describe("reader — fetchReaderListing (GET /api/sessions/{id}/reader, kb:anchor/sessions.reader)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes a listing with a populated plan and files, requesting the right URL", async () => {
    const body = {
      directory: "/Users/bob/code/muster",
      plan: {
        path: "/Users/bob/.claude/plans/say-hi.md",
        exists: true,
        modifiedAt: "2026-09-13T09:14:00Z",
        writtenAt: "2026-09-13T09:15:00Z",
      },
      files: [
        { path: "TODO.md", writtenAt: null },
        { path: "docs/adr/x.md", writtenAt: "2026-09-13T09:14:58Z" },
      ],
      scratch: null,
      listing: "git",
      truncated: false,
    };
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    const result = await fetchReaderListing(7);
    expect(result).toEqual({ ok: true, value: body });
    expect(fetchMock).toHaveBeenCalledWith("/api/sessions/7/reader", {
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("decodes plan: null — the transcript names no plan at all, never rejected", async () => {
    const body = {
      directory: "/Users/bob/code/muster",
      plan: null,
      files: [],
      scratch: null,
      listing: "walk",
      truncated: false,
    };
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    const result = await fetchReaderListing(7);
    expect(result).toEqual({ ok: true, value: body });
  });

  it("decodes a plan with exists: false and writtenAt: null (plan mode entered, nothing written yet)", async () => {
    const body = {
      directory: "/Users/bob/code/muster",
      plan: {
        path: "/Users/bob/.claude/plans/say-hi.md",
        exists: false,
        modifiedAt: null,
        writtenAt: null,
      },
      files: [],
      scratch: null,
      listing: "git",
      truncated: false,
    };
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    const result = await fetchReaderListing(7);
    expect(result).toEqual({ ok: true, value: body });
  });

  it("decodes truncated: true (the 20,000-file walk cap was hit)", async () => {
    const body = {
      directory: "/Users/bob/code/muster",
      plan: null,
      files: [{ path: "a.md", writtenAt: null }],
      scratch: null,
      listing: "walk",
      truncated: true,
    };
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    const result = await fetchReaderListing(7);
    expect(result).toEqual({ ok: true, value: body });
  });

  const scratchBody = (scratch: unknown) => ({
    directory: "/Users/bob/code/muster",
    plan: null,
    files: [],
    scratch,
    listing: "git",
    truncated: false,
  });

  it("decodes a scratch block with nested files, a null writtenAt, and plan.modifiedAt", async () => {
    const body = {
      ...scratchBody({
        dir: "/private/tmp/claude-501/-x/abc/scratchpad",
        files: [
          {
            path: "findings.md",
            modifiedAt: "2026-11-12T10:00:00Z",
            writtenAt: "2026-11-12T10:00:01Z",
          },
          {
            path: "notes/options.md",
            modifiedAt: "2026-11-12T09:00:00Z",
            writtenAt: null,
          },
        ],
      }),
      plan: {
        path: "/p.md",
        exists: true,
        modifiedAt: "2026-11-12T08:00:00Z",
        writtenAt: null,
      },
    };
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    expect(await fetchReaderListing(7)).toEqual({ ok: true, value: body });
  });

  it("decodes scratch with an empty file list (a folder with no markdown yet)", async () => {
    const body = scratchBody({
      dir: "/private/tmp/claude-501/-x/abc/scratchpad",
      files: [],
    });
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    expect(await fetchReaderListing(7)).toEqual({ ok: true, value: body });
  });

  it("decodes scratch: null (no scratchpad folder known), never rejected", async () => {
    const body = scratchBody(null);
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    expect(await fetchReaderListing(7)).toEqual({ ok: true, value: body });
  });

  it.each([
    ["scratch key absent", undefined],
    ["scratch is a string", "x"],
    ["scratch missing dir", { files: [] }],
    ["scratch missing files", { dir: "/d" }],
    ["scratch file missing modifiedAt", { dir: "/d", files: [{ path: "a.md", writtenAt: null }] }],
    [
      "scratch file with a numeric path",
      { dir: "/d", files: [{ path: 1, modifiedAt: "t", writtenAt: null }] },
    ],
    [
      "scratch file with a numeric writtenAt",
      { dir: "/d", files: [{ path: "a.md", modifiedAt: "t", writtenAt: 3 }] },
    ],
  ])("rejects %s", async (_name, scratch) => {
    fetchMock.mockResolvedValue(fakeResponse(true, scratchBody(scratch)));
    const result = await fetchReaderListing(7);
    expect(result.ok).toBe(false);
  });

  it("rejects a plan whose modifiedAt is missing or not a string", async () => {
    for (const plan of [
      { path: "/p.md", exists: true, writtenAt: null },
      { path: "/p.md", exists: true, modifiedAt: 5, writtenAt: null },
    ]) {
      fetchMock.mockResolvedValue(fakeResponse(true, { ...scratchBody(null), plan }));
      expect((await fetchReaderListing(7)).ok).toBe(false);
    }
  });

  it("rejects a listing missing directory", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        plan: null,
        files: [],
        listing: "git",
        truncated: false,
      }),
    );
    const result = await fetchReaderListing(7);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects a plan object missing exists", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        directory: "/tmp",
        plan: { path: "/tmp/plan.md" },
        files: [],
        scratch: null,
        listing: "git",
        truncated: false,
      }),
    );
    const result = await fetchReaderListing(7);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });

  it("rejects an unrecognized listing value", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, {
        directory: "/tmp",
        plan: null,
        files: [],
        scratch: null,
        listing: "find",
        truncated: false,
      }),
    );
    const result = await fetchReaderListing(7);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});

describe("reader — fetchReaderFile (GET /api/sessions/{id}/reader/file, kb:anchor/sessions.reader-file)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the raw text body verbatim on 200, never parsed as JSON", async () => {
    fetchMock.mockResolvedValue(fakeTextResponse("# Plan\n\nSome *markdown*.\n"));
    const result = await fetchReaderFile(7, "/Users/bob/code/muster/TODO.md");
    expect(result).toEqual({ ok: true, value: "# Plan\n\nSome *markdown*.\n" });
  });

  it("encodes the absolute path into the query string", async () => {
    fetchMock.mockResolvedValue(fakeTextResponse(""));
    await fetchReaderFile(7, "/Users/bob/code/muster/docs/a b.md");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/sessions/7/reader/file?path=" +
        encodeURIComponent("/Users/bob/code/muster/docs/a b.md"),
      { method: "GET", credentials: "same-origin" },
    );
  });
});
