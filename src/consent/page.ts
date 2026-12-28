import type { NotificationSwitch } from '../notify/permission.ts';
import type { ConsentStore } from './consent.ts';

/** Fills in the texts and shows the current choice with the buttons that apply to it. */
export async function mountConsentPage(
  doc: Document,
  store: ConsentStore,
  notifications: NotificationSwitch,
  i18n: { text: (key: string) => string; language: string },
): Promise<void> {
  doc.documentElement.lang = i18n.language;
  for (const el of doc.querySelectorAll<HTMLElement>('[data-text]')) el.textContent = i18n.text(el.dataset.text ?? '');

  const get = (id: string): HTMLElement => {
    const el = doc.getElementById(id);
    if (!el) throw new Error(`missing #${id}`);
    return el;
  };
  const show = (choice: boolean | undefined): void => {
    get('status').textContent = i18n.text(choice === undefined ? 'statusUndecided' : choice ? 'statusOn' : 'statusOff');
    get('agree').hidden = choice === true;
    get('decline').hidden = choice !== undefined;
    get('withdraw').hidden = choice !== true;
    get('reload').hidden = choice !== true;
    get('notify').hidden = choice !== true;
  };
  const choose = (choice: boolean) => (): void => {
    void store.set(choice).then(() => show(choice));
  };
  get('agree').addEventListener('click', choose(true));
  get('decline').addEventListener('click', choose(false));
  get('withdraw').addEventListener('click', choose(false));
  store.onChange(show);

  const showNotifications = async (): Promise<void> => {
    const on = await notifications.isOn().catch(() => false);
    get('notifyStatus').textContent = i18n.text(on ? 'notifyStatusOn' : 'notifyStatusOff');
    get('notifyOn').hidden = on;
    get('notifyOff').hidden = !on;
  };
  const switchTo = (change: () => Promise<unknown>) => (): void => {
    void change().catch(() => undefined).then(showNotifications);
  };
  get('notifyOn').addEventListener('click', switchTo(() => notifications.turnOn()));
  get('notifyOff').addEventListener('click', switchTo(() => notifications.turnOff()));
  notifications.onChange(() => void showNotifications());
  await showNotifications();
  show(await store.get().catch(() => undefined));
}
