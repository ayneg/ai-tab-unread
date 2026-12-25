/** Opens the consent page after installation, or after an update, if the user has not chosen yet. */

import { chromeConsentStore } from '../consent/consent.ts';

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason !== 'install' && reason !== 'update') return;
  void chromeConsentStore.get().then((choice) => {
    if (choice === undefined) return chrome.runtime.openOptionsPage();
  });
});
