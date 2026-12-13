import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { locateDroppedFile } from "./terminal";
import { fakeResponse } from "./testfakes";

describe("terminal — locateDroppedFile (POST /api/sessions/{id}/locate, kb:anchor/sessions.locate, plan file-drop-fix)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function makeFile(name: string, contents = "hello"): File {
    return new File([contents], name, { type: "application/octet-stream" });
  }

  it("uploads the file as multipart/form-data under the 'file' part and decodes the 200 path (REQ-2/REQ-3)", async () => {
    fetchMock.mockResolvedValue(
      fakeResponse(true, { path: "/Users/bob/Desktop/Screenshot 2026-08-30 at 14.35.00.png" }),
    );
    const file = makeFile("Screenshot 2026-08-30 at 14.35.00.png");
    const result = await locateDroppedFile(7, file);
    expect(result).toEqual({
      ok: true,
      value: { path: "/Users/bob/Desktop/Screenshot 2026-08-30 at 14.35.00.png" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(call[0]).toBe("/api/sessions/7/locate");
    expect(call[1].method).toBe("POST");
    expect(call[1].credentials).toBe("same-origin");
    const body = call[1].body as FormData;
    expect(body).toBeInstanceOf(FormData);
    const part = body.get("file");
    expect(part).toBeInstanceOf(File);
    expect((part as File).name).toBe("Screenshot 2026-08-30 at 14.35.00.png");
  });

  it("sends no Content-Type header itself, leaving the multipart boundary to the browser/FormData", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { path: "/tmp/x" }));
    await locateDroppedFile(1, makeFile("x"));
    const call = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(call[1].headers).toBeUndefined();
  });

  it("falls back to a generic error when the success body is missing path", async () => {
    fetchMock.mockResolvedValue(fakeResponse(true, { notPath: "oops" }));
    const result = await locateDroppedFile(1, makeFile("x"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("unknown_error");
  });
});
