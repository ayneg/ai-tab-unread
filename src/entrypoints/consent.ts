/** The consent page: opened after installation, from the toolbar icon and as the options page. The worker cleans up after a withdrawal. */

import { chromeConsentStore } from '../consent/consent.ts';
import { mountConsentPage } from '../consent/page.ts';
import { askForPermission } from '../consent/permission-switch.ts';
import { chromeNotificationSwitch } from '../notify/permission.ts';
import { chromeChatGptSwitch } from '../sites/chatgpt.ts';

void mountConsentPage(document, chromeConsentStore, { chatgpt: chromeChatGptSwitch, notify: chromeNotificationSwitch }, askForPermission, {
  text: (key) => chrome.i18n.getMessage(key),
  language: chrome.i18n.getMessage('language'),
});
