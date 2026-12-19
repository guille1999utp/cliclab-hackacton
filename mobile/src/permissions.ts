import { Capture, type Entry } from "./capture";

export type PermissionState = { notifications: boolean; sms: boolean };

const safeRead = <T,>(read: () => T, fallback: T): T => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

export const PERMISSION_POLL_MS = 1000;

export const samePermissions = (a: PermissionState, b: PermissionState): boolean =>
  a.notifications === b.notifications && a.sms === b.sms;

export const readPermissions = (): PermissionState => {
  if (Capture === null) return { notifications: false, sms: false };
  const capture = Capture;
  return {
    notifications: safeRead(() => capture.hasNotificationAccess(), false),
    sms: safeRead(() => capture.hasSmsPermission(), false),
  };
};

export const readActivity = (): Entry[] => {
  if (Capture === null) return [];
  const capture = Capture;
  return safeRead(() => capture.getActivity(), []);
};
