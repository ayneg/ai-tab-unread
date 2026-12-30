/**
 * The extension's page: consent, options and the list of unread conversations.
 * Opened after installation, from the toolbar icon and as the options page.
 * The worker cleans up after a withdrawal.
 */

import { chromeConsentStore } from '../consent/consent.ts';
import { mountConsentPage } from '../consent/page.ts';
import { askForPermission } from '../consent/permission-switch.ts';
import { isDescribed, type Describe, type IsOpen } from '../notify/messages.ts';
import { chromeNotificationSwitch } from '../notify/permission.ts';
import { chromeNotifySettings } from '../notify/settings.ts';
import { mountNotifySettings } from '../notify/settings-page.ts';
import { chromeChatGptSwitch } from '../sites/chatgpt.ts';
import { mountUnreadList, type OpenTab } from '../unread/list.ts';
import { chromeUnreadStore, listUnread } from '../unread/store.ts';

const text = (key: string): string => chrome.i18n.getMessage(key);
/** Undefined if the tab has none of our scripts, or is frozen and does not answer. */
const ask = (tabId: number, question: Describe | IsOpen): Promise<unknown> =>
  Promise.race([chrome.tabs.sendMessage(tabId, question, { frameId: 0 }).catch(() => undefined), new Promise((r) => setTimeout(r, 1000))]);

void mountConsentPage(document, chromeConsentStore, { chatgpt: chromeChatGptSwitch, notify: chromeNotificationSwitch }, askForPermission, {
  text,
  language: text('language'),
});
void mountNotifySettings(document, chromeNotifySettings, chromeNotificationSwitch);
void mountUnreadList(
  document,
  {
    unread: async () => ((await chromeConsentStore.get()) === true ? listUnread() : []),
    async tabs() {
      const answers = await Promise.all(
        // Without the "tabs" permission this gives no addresses or titles.
        (await chrome.tabs.query({})).map(async ({ id: tabId }): Promise<OpenTab[]> => {
          const answer = tabId === undefined ? undefined : await ask(tabId, { type: 'describe' });
          return tabId !== undefined && isDescribed(answer) ? [{ ...answer, tabId }] : [];
        }),
      );
      return answers.flat();
    },
    async go({ tabId, id }) {
      if ((await ask(tabId, { type: 'is-open', id })) !== true) return false;
      const tab = await chrome.tabs.update(tabId, { active: true });
      if (tab) await chrome.windows.update(tab.windowId, { focused: true });
      if ((await chrome.tabs.getCurrent()) === undefined) window.close(); // the popup
      return true;
    },
    remove: async (ids) => void (await Promise.all(ids.map((id) => chromeUnreadStore.remove(id)))),
    onChange(listener) {
      chromeUnreadStore.onChange(listener);
      chromeConsentStore.onChange(listener);
    },
  },
  text,
);
