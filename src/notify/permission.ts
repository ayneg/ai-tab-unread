/** The optional `notifications` permission is the on/off switch for notifications. */

import type { PermissionSwitch } from '../consent/permission-switch.ts';

const NOTIFICATIONS: chrome.permissions.Permissions = { permissions: ['notifications'] };

export const chromeNotificationSwitch: PermissionSwitch = {
  isOn: () => chrome.permissions.contains(NOTIFICATIONS),
  turnOn: () => chrome.permissions.request(NOTIFICATIONS),
  async turnOff() {
    // Remove what is on screen first: afterwards the API is gone.
    if (await chrome.permissions.contains(NOTIFICATIONS))
      for (const id of Object.keys(await chrome.notifications.getAll())) await chrome.notifications.clear(id);
    await chrome.storage.session.clear();
    return chrome.permissions.remove(NOTIFICATIONS);
  },
  onChange(listener) {
    chrome.permissions.onAdded.addListener(listener);
    chrome.permissions.onRemoved.addListener(listener);
  },
};
