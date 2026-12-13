// The rail's two group dialogs, wired: Delete group… (what becomes of its sessions) and the New
// group dialog that names a group made from sessions that already exist. Split out of
// features/groups.ts the way launchgroup.ts is split out of launch.ts. `render/groupdialogs.ts` is
// the DOM half; `features/groups.ts` looks the markup up and hands it in (as `launch.ts` does for
// `launchgroup.ts`), and this module composes the copy (`features/groupscopy.ts`),
// decides what a confirm sends and hands the daemon's answer to actions' batch path. The New group
// dialog closes on any status change, so a stale name cannot be submitted against a dropped
// connection; the delete confirm closes through confirm/dialog.ts.
import { createGroup, deleteGroup } from "../api/groups";
import type { ApiResult } from "../api/http";
import type { App } from "../app";
import type { BatchResult } from "../protocol/batch";
import {
  type DeleteChoiceValue,
  type DeleteGroupElements,
  initDeleteGroupDialog,
  initNewGroupDialog,
  type NewGroupElements,
} from "../render/groupdialogs";
import { groupsInRailOrder, type Section } from "../sessions/sections";
import {
  DELETE_CHOICES,
  DELETE_CONFIRM_LABEL,
  deleteGroupBody,
  deleteGroupTitle,
  NEW_GROUP_DIALOG_TITLE,
  newGroupFromTitle,
} from "./groupscopy";

export interface GroupsDialogsElements {
  newGroup: NewGroupElements;
  deleteGroup: DeleteGroupElements;
}

export interface GroupsDialogsDeps {
  runBatch(ids: readonly number[], request: Promise<ApiResult<BatchResult>>): void;
  /** The one writer of `#action-error` (features/actions.ts). */
  showError(message: string | null): void;
}

export interface GroupsDialogsHandle {
  /** Opens the delete dialog for `section`, a group (not Ungrouped). */
  openDelete(section: Section): void;
  /** Opens the dialog that names a group made from `ids` — the one place a group is named in a
   * dialog, because the sessions already exist. */
  promptNewGroupFrom(ids: readonly number[]): void;
  promptNewGroup(): void;
}

export function initGroupsDialogs(
  app: App,
  elements: GroupsDialogsElements,
  deps: GroupsDialogsDeps,
): GroupsDialogsHandle {
  // The group the delete dialog is open for.
  let deleting: Section | null = null;

  function confirmDelete(choice: DeleteChoiceValue, to: number | null): void {
    const section = deleting;
    deleting = null;
    if (!section || section.id === null) return;
    const disposition =
      choice === "move" && to !== null
        ? ({ sessions: "move", to } as const)
        : ({ sessions: choice === "remove" ? "remove" : "ungroup" } as const);
    const members = choice === "remove" ? section.cards.map((card) => card.id) : [];
    deps.runBatch(
      members,
      deleteGroup(section.id, disposition).then((result) =>
        result.ok ? { ok: true as const, value: result.value.sessions } : result,
      ),
    );
  }

  const newGroupDialog = initNewGroupDialog(elements.newGroup);
  const deleteDialog = initDeleteGroupDialog(elements.deleteGroup, { onConfirm: confirmDelete });
  app.on("status", () => newGroupDialog.close());

  function openNaming(title: string, ids: readonly number[] | undefined): void {
    newGroupDialog.open({
      title,
      submit: async (name) => {
        const result = await createGroup(name, ids);
        if (!result.ok) return result.error.message;
        deps.showError(null);
        return null;
      },
    });
  }

  return {
    openDelete(section) {
      if (section.id === null) return;
      deleting = section;
      deleteDialog.open({
        title: deleteGroupTitle(section.name),
        body: deleteGroupBody(section.cards.length),
        confirmLabel: DELETE_CONFIRM_LABEL,
        labels: DELETE_CHOICES,
        hasMembers: section.cards.length > 0,
        targets: groupsInRailOrder(app.state.groups)
          .filter((g) => g.id !== section.id)
          .map((g) => ({ id: g.id, name: g.name })),
        connected: app.state.connection === "connected",
      });
    },
    promptNewGroupFrom(ids) {
      openNaming(newGroupFromTitle(ids.length), ids);
    },
    promptNewGroup() {
      openNaming(NEW_GROUP_DIALOG_TITLE, undefined);
    },
  };
}
