/** The consent page: opened after installation, from the toolbar icon and as the options page. */

import { chromeConsentStore } from '../consent/consent.ts';
import { mountConsentPage } from '../consent/page.ts';

void mountConsentPage(document, chromeConsentStore, {
  text: (key) => chrome.i18n.getMessage(key),
  language: chrome.i18n.getMessage('language'),
});
