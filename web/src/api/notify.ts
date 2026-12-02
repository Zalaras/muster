import {
  type NotifyTestResponse,
  type PermissionReport,
  type PresenceResponse,
  parseNotifyTestResponse,
  parsePresenceResponse,
} from "../protocol/notify";
import { requestJson, type ApiResult } from "./http";

export interface PresenceReport {
  tab: string;
  visible: boolean;
  focused: boolean;
  permission: PermissionReport;
}

export async function putPresence(report: PresenceReport): Promise<ApiResult<PresenceResponse>> {
  return requestJson("PUT", "/api/notify/presence", parsePresenceResponse, report);
}

export async function postNotifyTest(tab: string): Promise<ApiResult<NotifyTestResponse>> {
  return requestJson("POST", "/api/notify/test", parseNotifyTestResponse, { tab });
}
