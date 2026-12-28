/**
 * The optional `notifications` permission is the on/off switch: there is no
 * separate setting that could disagree with it.
 */

const NOTIFICATIONS: chrome.permissions.Permissions = { permissions: ['notifications'] };

export interface NotificationSwitch {
  isOn(): Promise<boolean>;
  /** Asks the user. Must be called directly from a click. */
  turnOn(): Promise<unknown>;
  turnOff(): Promise<unknown>;
  onChange(listener: () => void): void;
}

export const chromeNotificationSwitch: NotificationSwitch = {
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
