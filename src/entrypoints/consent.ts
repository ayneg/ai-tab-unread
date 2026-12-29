/** The consent page: opened after installation, from the toolbar icon and as the options page. */

import { chromeConsentStore } from '../consent/consent.ts';
import { mountConsentPage } from '../consent/page.ts';
import { askForPermission } from '../consent/permission-switch.ts';
import { chromeNotificationSwitch } from '../notify/permission.ts';
import { chromeChatGptSwitch } from '../sites/chatgpt.ts';
import { tidyUnread } from '../unread/store.ts';

const store = {
  ...chromeConsentStore,
  set: async (agreed: boolean): Promise<void> => {
    await chromeConsentStore.set(agreed);
    if (agreed) return;
    await tidyUnread(); // deletes every entry
    await Promise.all([chromeNotificationSwitch.turnOff(), chromeChatGptSwitch.turnOff()]);
  },
};
void mountConsentPage(document, store, { chatgpt: chromeChatGptSwitch, notify: chromeNotificationSwitch }, askForPermission, {
  text: (key) => chrome.i18n.getMessage(key),
  language: chrome.i18n.getMessage('language'),
});
