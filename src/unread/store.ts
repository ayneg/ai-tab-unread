/**
 * Which conversations have a red dot, kept across reloads and restarts.
 *
 * One entry per conversation, so tabs never overwrite each other's entries:
 *   "unread:<first 32 hex digits of SHA-256(conversation key)>" -> time in ms
 * No address, title or text. An entry goes when the conversation is viewed,
 * after MAX_AGE_MS, or when consent is withdrawn.
 */

import { chromeConsentStore } from '../consent/consent.ts';

export interface UnreadStore {
  idOf(conversationKey: string): Promise<string>;
  has(id: string): Promise<boolean>;
  add(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Changes made by any tab, this one included. Returns the unsubscriber. */
  onChange(listener: (id: string, unread: boolean) => void): () => void;
}

const PREFIX = 'unread:';
const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_AGE_MS = 30 * DAY_MS;

/** False for damaged entries and for times too far in the future or the past. */
export const isCurrent = (value: unknown, now: number): boolean =>
  typeof value === 'number' && value > now - MAX_AGE_MS && value < now + DAY_MS;

export const chromeUnreadStore: UnreadStore = {
  async idOf(conversationKey) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(conversationKey));
    return Array.from(new Uint8Array(digest, 0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  },
  async has(id) {
    const key = PREFIX + id;
    return isCurrent((await chrome.storage.local.get(key))[key], Date.now());
  },
  async add(id) {
    const key = PREFIX + id;
    await chrome.storage.local.set({ [key]: Date.now() });
    // Consent may have been withdrawn, and the entries deleted, just before.
    if ((await chromeConsentStore.get()) !== true) await chrome.storage.local.remove(key);
  },
  remove: (id) => chrome.storage.local.remove(PREFIX + id),
  onChange(listener) {
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>): void => {
      for (const [key, { newValue }] of Object.entries(changes))
        if (key.startsWith(PREFIX)) listener(key.slice(PREFIX.length), isCurrent(newValue, Date.now()));
    };
    chrome.storage.local.onChanged.addListener(onChanged);
    return () => chrome.storage.local.onChanged.removeListener(onChanged);
  },
};

/** Ids of the unread conversations, newest first. */
export async function listUnread(): Promise<string[]> {
  const now = Date.now();
  return Object.entries(await chrome.storage.local.get(null))
    .filter(([key, value]) => key.startsWith(PREFIX) && isCurrent(value, now))
    .sort(([, a], [, b]) => Number(b) - Number(a))
    .map(([key]) => key.slice(PREFIX.length));
}

/** Deletes old and damaged entries, or all of them when there is no consent. */
export async function tidyUnread(agreed: boolean): Promise<void> {
  const now = Date.now();
  const stale = Object.entries(await chrome.storage.local.get(null))
    .filter(([key, value]) => key.startsWith(PREFIX) && !(agreed && isCurrent(value, now)))
    .map(([key]) => key);
  if (stale.length > 0) await chrome.storage.local.remove(stale);
}
