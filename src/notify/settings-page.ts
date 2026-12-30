import { SERVICES } from '../sites/services.ts';
import type { PermissionSwitch } from '../consent/permission-switch.ts';
import { asSettings, type NotifySettingsStore } from './settings.ts';

/** The choices below the notification switch, there only while it is on. */
export async function mountNotifySettings(doc: Document, store: NotifySettingsStore, notifications: Pick<PermissionSwitch, 'isOn' | 'onChange'>): Promise<void> {
  const get = <T extends HTMLElement>(id: string): T => {
    const el = doc.getElementById(id);
    if (!el) throw new Error(`missing #${id}`);
    return el as T;
  };
  const names = get<HTMLInputElement>('notifyNames');
  const selects = SERVICES.map((service) => [service, get<HTMLSelectElement>(`notify${service}`)] as const);
  const refresh = async (): Promise<void> => {
    const settings = await store.get().catch(() => asSettings(undefined));
    names.checked = settings.names;
    for (const [service, select] of selects) select.value = settings.modes[service];
    get('notifySettings').hidden = !(await notifications.isOn().catch(() => false));
  };
  const save = (): void => {
    const settings = asSettings({ names: names.checked, modes: Object.fromEntries(selects.map(([service, select]) => [service, select.value])) });
    void store.set(settings).catch(refresh);
  };
  for (const el of [names, ...selects.map(([, select]) => select)]) el.addEventListener('change', save);
  store.onChange(() => void refresh());
  notifications.onChange(() => void refresh());
  await refresh();
}
