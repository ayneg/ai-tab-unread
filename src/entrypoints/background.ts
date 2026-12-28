/**
 * Opens the consent page after installation or an update if the user has not
 * chosen yet, or agreed to an older text. Also deletes outdated unread entries.
 */

import { chromeConsentStore } from '../consent/consent.ts';
import { tidyUnread } from '../unread/store.ts';

const tidy = (): void => void tidyUnread().catch(() => undefined);

chrome.runtime.onStartup.addListener(tidy);
chrome.runtime.onInstalled.addListener(({ reason }) => {
  tidy();
  if (reason !== 'install' && reason !== 'update') return;
  void chromeConsentStore.get().then((choice) => {
    if (choice === undefined) return chrome.runtime.openOptionsPage();
  });
});
