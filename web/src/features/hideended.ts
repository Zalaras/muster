import { sendPrefsPatch } from "../api/prefs";
import type { MenuEntry } from "../render/menu";

export const HIDE_ENDED_LABEL = "Hide ended sessions";
export const SHOW_ENDED_LABEL = "Show ended sessions";

export function hideEndedEntry(hidden: boolean, count: number, connected: boolean): MenuEntry {
  const entry: MenuEntry = {
    kind: "item",
    label: hidden ? SHOW_ENDED_LABEL : HIDE_ENDED_LABEL,
    disabled: !connected,
    onSelect: () => sendPrefsPatch({ hideEnded: !hidden }),
  };
  return hidden ? { ...entry, hint: `${count} hidden` } : entry;
}

export function revealEnded(): void {
  sendPrefsPatch({ hideEnded: false });
}
