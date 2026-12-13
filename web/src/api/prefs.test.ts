import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { putPrefs } from "./prefs";
import { refreshUsage } from "./usage";
import { fakeStatusResponse } from "./testfakes";

describe("prefs — putPrefs (PUT /api/prefs, kb:anchor/prefs.put)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes a bare 204 with no body as success, never trying to parse a body", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    const result = await putPrefs({ view: "tiles" });
    expect(result).toEqual({ ok: true, value: null });
  });

  it("sends only the field(s) the caller supplies (a single-field PUT), with same-origin credentials", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    await putPrefs({ density: "3x2" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/prefs",
      expect.objectContaining({
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ density: "3x2" }),
      }),
    );
  });

  it("can send both fields in one request", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    await putPrefs({ view: "focus", density: "2x2" });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({ view: "focus", density: "2x2" });
  });

  // UsageModel joins view/density as a third optional field.
  it("sends a usageModel-only PUT (a select change) as its own single field", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    const result = await putPrefs({ usageModel: "Opus" });
    expect(result).toEqual({ ok: true, value: null });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({ usageModel: "Opus" });
  });

  it("can send usageModel alongside view/density in one request", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(204));
    await putPrefs({ view: "tiles", density: "3x2", usageModel: "Fable" });
    const call = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(call[1].body)).toEqual({
      view: "tiles",
      density: "3x2",
      usageModel: "Fable",
    });
  });
});

describe("prefs — refreshUsage (POST /api/usage/refresh, kb:anchor/usage.refresh, plan usage-model-bar REQ-7)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes a bare 202 with no body as success, never trying to parse a body", async () => {
    fetchMock.mockResolvedValue(fakeStatusResponse(202));
    const result = await refreshUsage();
    expect(result).toEqual({ ok: true, value: null });
    expect(fetchMock).toHaveBeenCalledWith("/api/usage/refresh", {
      method: "POST",
      credentials: "same-origin",
    });
  });
});
