import type { PastSession } from "../api/launch";
import type { LaunchTab } from "../sessions/permission";

export const NEW_HINT =
  "Claude can read and change this session in Muster (notes, title, groups…) with the musterd command line. Ending or removing sessions still asks.";
export const KEPT_HINT = "Kept from this session's earlier Muster launch.";
export const FOLDER_HINT = "This folder's last choice.";

export function pluginForPick(
  pick: Pick<PastSession, "plugin"> | null,
  folderLast: boolean | null,
): { checked: boolean; kept: boolean } {
  if (pick && pick.plugin !== null) return { checked: pick.plugin, kept: true };
  return { checked: folderLast ?? false, kept: false };
}

export function pluginHint(tab: LaunchTab, kept: boolean): string {
  if (tab === "new") return NEW_HINT;
  return kept ? KEPT_HINT : FOLDER_HINT;
}
