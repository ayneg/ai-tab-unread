/** An optional Chrome permission used as an on/off switch, so that no separate setting can disagree with it. */
export interface PermissionSwitch {
  readonly needs: chrome.permissions.Permissions;
  isOn(): Promise<boolean>;
  turnOff(): Promise<unknown>;
  onChange(listener: () => void): void;
}

/** Turns switches on with a single question from Chrome. Must be called directly from a click. */
export const askForPermission = (needs: readonly chrome.permissions.Permissions[]): Promise<unknown> =>
  chrome.permissions.request({
    permissions: needs.flatMap((n) => n.permissions ?? []),
    origins: needs.flatMap((n) => n.origins ?? []),
  });
