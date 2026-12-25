/**
 * The user's choice, and the gate in front of everything that looks at a page.
 *
 * Only this choice is stored: `true` (agreed) or `false` (declined or
 * withdrawn). Anything else, including a failed read, means "not agreed".
 */

export interface ConsentStore {
  /** undefined: the user has not chosen yet. */
  get(): Promise<boolean | undefined>;
  set(agreed: boolean): Promise<void>;
  onChange(listener: (agreed: boolean | undefined) => void): void;
}

const KEY = 'consent';
const asChoice = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined);

export const chromeConsentStore: ConsentStore = {
  get: async () => asChoice((await chrome.storage.local.get(KEY))[KEY]),
  set: (agreed) => chrome.storage.local.set({ [KEY]: agreed }),
  onChange: (listener) =>
    chrome.storage.local.onChanged.addListener((changes) => {
      const change = changes[KEY];
      if (change) listener(asChoice(change.newValue));
    }),
};

/**
 * Calls `start` once the user has agreed, and the function it returned as soon
 * as the agreement is withdrawn. Until then `start` is not called at all.
 */
export async function runWithConsent(store: ConsentStore, start: () => () => void): Promise<void> {
  let stop: (() => void) | undefined;
  let changed = false;
  const apply = (agreed: boolean | undefined): void => {
    if (agreed === true) {
      stop ??= start();
    } else {
      stop?.();
      stop = undefined;
    }
  };
  store.onChange((agreed) => {
    changed = true;
    apply(agreed);
  });
  const initial = await store.get().catch(() => undefined);
  if (!changed) apply(initial); // a change that arrived meanwhile is newer
}
