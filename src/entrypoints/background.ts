/**
 * Opens the consent page after installation or an update if the user has not
 * chosen yet, or agreed to an older text, and marks the toolbar icon until then;
 * afterwards the icon shows how many conversations are unread. Deletes outdated unread entries.
 * Runs the content script on ChatGPT and shows a notification for a
 * completion, each only if the user has turned that on.
 */

import { chromeConsentStore } from '../consent/consent.ts';
import { Notifier, type Records } from '../notify/notifier.ts';
import { chromeNotificationSwitch } from '../notify/permission.ts';
import { chromeNotifySettings } from '../notify/settings.ts';
import { chromeChatGptSwitch, syncChatGpt } from '../sites/chatgpt.ts';
import { chromeUnreadStore, listUnread, tidyUnread } from '../unread/store.ts';

const tidy = (): void => {
  void chromeConsentStore.get().then(cleanUp).catch(() => undefined);
  sync();
};
/**
 * Deletes what must not be kept; after a withdrawal also the permissions. Done
 * here and not on the consent page, which may be closed right after the click.
 * `choice` is the one that was just made: reading it again could find a newer
 * agreement, and what belongs to the old one would stay.
 */
const cleanUp = async (choice: boolean | undefined): Promise<void> => {
  // First, so that reports already received are void from now on.
  const forgotten = choice === false ? notifier.forget() : undefined;
  await tidyUnread(choice === true);
  if (choice !== false) return;
  await forgotten;
  await Promise.all([chromeNotifySettings.forget(), chromeNotificationSwitch.turnOff(), chromeChatGptSwitch.turnOff()]);
};
/** One after another, so that a registration is never made twice. */
let syncing: Promise<void> = Promise.resolve();
const sync = (): void => {
  syncing = syncing.then(syncChatGpt).catch(() => undefined);
};

chrome.runtime.onStartup.addListener(tidy);
chrome.runtime.onInstalled.addListener(({ reason }) => {
  tidy();
  if (reason !== 'install' && reason !== 'update') return;
  void chromeConsentStore.get().then((choice) => {
    if (choice === undefined) return chrome.runtime.openOptionsPage();
  });
});

/** Number of unread conversations, or "!": without an answer nothing works, which is easy to miss once the page is closed. */
const showBadge = async (): Promise<void> => {
  const choice = await chromeConsentStore.get();
  const count = choice === true ? (await listUnread()).length : 0;
  await chrome.action.setBadgeBackgroundColor({ color: choice === undefined ? '#f5a524' : '#e5484d' });
  await chrome.action.setBadgeText({ text: choice === undefined ? '!' : count === 0 ? '' : count > 99 ? '99+' : String(count) });
};
/** One after another, so that the last one shows the latest state. */
let badge: Promise<void> = Promise.resolve();
const updateBadge = (): void => {
  badge = badge.then(showBadge).catch(() => undefined);
};
updateBadge(); // Chrome forgets the badge when it closes
chromeConsentStore.onChange(updateBadge);
chromeUnreadStore.onChange(updateBadge);
chromeConsentStore.onChange((choice) => void cleanUp(choice).catch(() => undefined));

const REPORTS = 'reports';
const notifier = new Notifier({
  allowed: async () => (await chromeConsentStore.get()) === true && (await chromeNotificationSwitch.isOn()),
  settings: () => chromeNotifySettings.get(),
  load: async () => ((await chrome.storage.session.get(REPORTS))[REPORTS] ?? {}) as Records,
  save: (records) => chrome.storage.session.set({ [REPORTS]: records }),
  forget: () => chrome.storage.session.remove(REPORTS),
  show: async (notificationId, service, name) => {
    await chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
      title: name ?? service,
      message: name === undefined ? chrome.i18n.getMessage('notificationMessage') : chrome.i18n.getMessage('notificationNamed', service),
    });
  },
  clear: async (notificationId) => void (await chrome.notifications.clear(notificationId)),
  ask: async (tabId, question) => (await chrome.tabs.sendMessage(tabId, question, { frameId: 0 }).catch(() => false)) === true,
  focus: async (tabId) => {
    const tab = await chrome.tabs.update(tabId, { active: true });
    if (tab) await chrome.windows.update(tab.windowId, { focused: true });
  },
  now: () => Date.now(),
});

chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
  const tabId = sender.tab?.id;
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || tabId === undefined || !sender.url) return;
  const done = (): void => respond();
  void notifier.onMessage(message, { tabId, host: new URL(sender.url).hostname }).then(done, done);
  return true; // answered later, which keeps the worker alive until then
});

// The API exists only while the permission is granted.
const onClicked = (notificationId: string): void => void notifier.onClick(notificationId).catch(() => undefined);
const listen = (): void => chrome.notifications?.onClicked.addListener(onClicked);
listen();
chrome.permissions.onAdded.addListener(listen);
chrome.permissions.onAdded.addListener(sync);
chrome.permissions.onRemoved.addListener(sync);
chrome.permissions.onRemoved.addListener(({ permissions }) => {
  if (permissions?.includes('notifications')) void notifier.forget().catch(() => undefined);
});
