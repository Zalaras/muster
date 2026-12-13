// The rail groups' composed text — menu labels, the delete-group dialogs'
// titles and bodies. DOM-free decisions with no DOM caller of their own: the
// controllers (features/groups.ts and its groupsdialogs.ts / groupsselect.ts,
// features/focus.ts) hand the strings to
// `render/` builders, which only ever assign them to `textContent`. The singular/plural noun
// phrase is `sessions/sections.ts`'s `sessionsPhrase`, shared with the header popover.
import {
  NEW_GROUP_CHOICE,
  NO_GROUP_CHOICE,
  sessionsPhrase,
  UNGROUPED_NAME,
} from "../sessions/sections";

export const MENU_LABELS = {
  newGroup: NEW_GROUP_CHOICE,
  collapseAll: "Collapse all groups",
  expandAll: "Expand all groups",
  rename: "Rename",
  collapse: "Collapse",
  expand: "Expand",
  stopAll: "Stop all…",
  ungroup: "Ungroup",
  deleteGroup: "Delete group…",
  moveTo: "Move to",
  ungrouped: UNGROUPED_NAME,
  noGroup: NO_GROUP_CHOICE,
} as const;

/** The chord the rail menu's New group item shows. */
export const NEW_GROUP_CHORD = "⌥⌘G";

export function selectAllLabel(n: number): string {
  return `Select all (${n})`;
}

/** The selection bar's count: `3 selected`, or the prompt at zero. */
export function selectionCount(n: number): string {
  return n === 0 ? "Select sessions" : `${n} selected`;
}

/** `#rail-count`: the plain total (`0` with no sessions), or `n of m` while the filter hides a card. */
export function railCountText(shown: number, total: number, hides: boolean): string {
  return hides && total > 0 ? `${shown} of ${total}` : String(total);
}

export function deleteGroupTitle(name: string): string {
  return `Delete group “${name}”?`;
}

/** The dialog's lead line; an empty group has nothing to choose, so it says so alone. */
export function deleteGroupBody(members: number): string {
  if (members === 0) return "The group is empty; nothing else changes.";
  return `The group goes away. Choose what happens to its ${sessionsPhrase(members)}.`;
}

export type DeleteChoice = "ungroup" | "move" | "remove";

export const DELETE_CHOICES: Record<DeleteChoice, { label: string; hint: string }> = {
  ungroup: {
    label: "Move them to Ungrouped",
    hint: "They keep their order and stay in the rail, ungrouped.",
  },
  move: {
    label: "Move them to another group",
    hint: "They go to the end of the group you pick.",
  },
  remove: {
    label: "Stop and remove them",
    hint: "Live sessions are stopped first. Removed sessions cannot be resumed.",
  },
};

export const DELETE_CONFIRM_LABEL = "Delete group";

export const NEW_GROUP_DIALOG_TITLE = "New group";

export function newGroupFromTitle(n: number): string {
  return `New group from ${sessionsPhrase(n)}`;
}
