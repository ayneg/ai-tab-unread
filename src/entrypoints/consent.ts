/** The consent page: opened after installation, from the toolbar icon and as the options page. */

import { chromeConsentStore } from '../consent/consent.ts';
import { mountConsentPage } from '../consent/page.ts';
import { tidyUnread } from '../unread/store.ts';

const store = {
  ...chromeConsentStore,
  set: async (agreed: boolean): Promise<void> => {
    await chromeConsentStore.set(agreed);
    if (!agreed) await tidyUnread(); // deletes every entry
  },
};
void mountConsentPage(document, store, {
  text: (key) => chrome.i18n.getMessage(key),
  language: chrome.i18n.getMessage('language'),
});
