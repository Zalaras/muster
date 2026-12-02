import type { PermissionReport } from "../protocol/notify";

export interface PresenceValues {
  visible: boolean;
  focused: boolean;
  permission: PermissionReport;
}

export interface PresenceReporter {
  check(values: PresenceValues, force?: boolean): void;
}

export function createPresenceReporter(send: (values: PresenceValues) => void): PresenceReporter {
  let last: PresenceValues | null = null;
  return {
    check(values, force = false) {
      const same =
        last !== null &&
        last.visible === values.visible &&
        last.focused === values.focused &&
        last.permission === values.permission;
      if (same && !force) return;
      last = { ...values };
      send(last);
    },
  };
}

const TAB_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export function newTabId(): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return TAB_ID_PATTERN.test(id) ? id : `tab-${Date.now().toString(36)}`;
}
