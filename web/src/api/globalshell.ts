import { isRecord } from "../protocol/decode";
import { requestJson, type ApiResult } from "./http";

export interface EnsureGlobalShellResult {
  created: boolean;
}

function parseEnsureResult(value: unknown): EnsureGlobalShellResult | null {
  if (!isRecord(value)) return null;
  const created = value["created"];
  if (typeof created !== "boolean") return null;
  return { created };
}

export async function ensureGlobalShell(): Promise<ApiResult<EnsureGlobalShellResult>> {
  return requestJson("POST", "/api/global-shell", parseEnsureResult);
}
