/**
 * ChatGPT is an optional site: the user turns it on on the extension's page.
 *
 * Chrome's permission for chatgpt.com is the switch. The worker mirrors it into
 * the content script registration and into `storage.local`, which the scripts
 * running in open tabs watch: Chrome does not stop those when a permission goes.
 */

import type { ConsentStore } from '../consent/consent.ts';
import type { PermissionSwitch } from '../consent/permission-switch.ts';

const ACCESS: chrome.permissions.Permissions = { permissions: ['scripting'], origins: ['https://chatgpt.com/*'] };
const SCRIPT_ID = 'chatgpt';
const KEY = 'chatgpt';
/** Increase whenever the text next to the button covers more than before. */
const ON = 1;

const isOn = (): Promise<boolean> => chrome.permissions.contains(ACCESS);

/** Worker: after every start of Chrome or the extension, and when permissions change. */
export async function syncChatGpt(): Promise<void> {
  const on = await isOn();
  // Without the permission Chrome does not run a script that is still registered.
  if (on && (await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] })).length === 0)
    await chrome.scripting.registerContentScripts([
      { id: SCRIPT_ID, matches: ['https://chatgpt.com/*'], js: ['content.js'], runAt: 'document_idle' },
    ]);
  if (on) await chrome.storage.local.set({ [KEY]: ON });
  else await chrome.storage.local.remove(KEY);
}

export const chromeChatGptSwitch: PermissionSwitch = {
  needs: ACCESS,
  isOn,
  async turnOff() {
    await chrome.storage.local.remove(KEY); // stops the open tabs at once
    return chrome.permissions.remove(ACCESS);
  },
  onChange(listener) {
    chrome.permissions.onAdded.addListener(listener);
    chrome.permissions.onRemoved.addListener(listener);
  },
};

/** For a tab on chatgpt.com: the general consent and this switch, both. */
export const chatGptConsent = (general: ConsentStore): Pick<ConsentStore, 'get' | 'onChange'> => {
  const get = async (): Promise<boolean> =>
    (await general.get()) === true && (await chrome.storage.local.get(KEY))[KEY] === ON;
  return {
    get,
    onChange(listener) {
      /** Changes with every change of either: an answer read before the latest one is void. */
      let epoch = 0;
      const recheck = (): void => {
        const mine = ++epoch;
        const answer = (agreed: boolean | undefined): void => {
          if (mine === epoch) listener(agreed);
        };
        void get().then(answer, () => answer(undefined));
      };
      general.onChange((agreed) => {
        if (agreed === true) return recheck();
        epoch++;
        listener(agreed);
      });
      chrome.storage.local.onChanged.addListener((changes) => {
        if (KEY in changes) recheck();
      });
    },
  };
};
