import { isRecord } from "../protocol/decode";
import { requestJson, type ApiResult } from "./http";

export interface OpenPathResult {
  action: "opened" | "revealed";
}

function parseOpenPathResult(value: unknown): OpenPathResult | null {
  if (!isRecord(value)) return null;
  const action = value["action"];
  if (action !== "opened" && action !== "revealed") return null;
  return { action };
}

export async function openPath(path: string): Promise<ApiResult<OpenPathResult>> {
  return requestJson("POST", "/api/open-path", parseOpenPathResult, { path });
}
