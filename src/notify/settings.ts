/** What the notifications show and for which services. Used only while they are turned on (permission.ts). */

import { SERVICES, type Service } from '../sites/services.ts';

/** `site`: the user relies on the service's own notifications. For this extension the same as `off`. */
export const MODES = ['extension', 'site', 'off'] as const;
export type Mode = (typeof MODES)[number];
export interface NotifySettings {
  /** Show the conversation's name. */
  names: boolean;
  modes: Record<Service, Mode>;
}
export interface NotifySettingsStore {
  get(): Promise<NotifySettings>;
  set(settings: NotifySettings): Promise<void>;
  onChange(listener: () => void): void;
}

const KEY = 'notify';

export function asSettings(value: unknown): NotifySettings {
  const { names, modes }: { names?: unknown; modes?: unknown } = typeof value === 'object' && value !== null ? value : {};
  const stored: Partial<Record<Service, unknown>> = typeof modes === 'object' && modes !== null ? modes : {};
  const mode = (service: Service): Mode => MODES.find((m) => m === stored[service]) ?? 'extension';
  return { names: names !== false, modes: Object.fromEntries(SERVICES.map((s) => [s, mode(s)])) as Record<Service, Mode> };
}

export const chromeNotifySettings: NotifySettingsStore & { forget(): Promise<void> } = {
  get: async () => asSettings((await chrome.storage.local.get(KEY))[KEY]),
  set: (settings) => chrome.storage.local.set({ [KEY]: settings }),
  forget: () => chrome.storage.local.remove(KEY),
  onChange: (listener) =>
    chrome.storage.local.onChanged.addListener((changes) => {
      if (KEY in changes) listener();
    }),
};
