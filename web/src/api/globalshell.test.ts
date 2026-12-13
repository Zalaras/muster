import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureGlobalShell } from "./globalshell";
import { openPath } from "./openpath";
import { fakeResponse } from "./testfakes";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ensureGlobalShell (POST /api/global-shell, kb:anchor/global-shell.ensure)", () => {
  it.each([true, false])("decodes created: %s", async (created) => {
    fetchMock.mockResolvedValue(fakeResponse(true, { created }));
    expect(await ensureGlobalShell()).toEqual({ ok: true, value: { created } });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/global-shell");
    expect(init.method).toBe("POST");
  });

  it.each([
    ["missing created", {}],
    ["non-boolean created", { created: "true" }],
    ["a non-object body", []],
  ])("rejects %s", async (_n, body) => {
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    const r = await ensureGlobalShell();
    expect(r.ok).toBe(false);
  });
});

describe("openPath (POST /api/open-path, kb:anchor/terminal.open-path)", () => {
  it.each(["opened", "revealed"])("decodes action %s and sends the path", async (action) => {
    fetchMock.mockResolvedValue(fakeResponse(true, { action }));
    expect(await openPath("~/x")).toEqual({ ok: true, value: { action } });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/open-path");
    expect(JSON.parse(init.body as string)).toEqual({ path: "~/x" });
  });

  it.each([
    ["an unknown action", { action: "ran" }],
    ["a missing action", {}],
  ])("rejects %s", async (_n, body) => {
    fetchMock.mockResolvedValue(fakeResponse(true, body));
    expect((await openPath("/x")).ok).toBe(false);
  });
});
