import type { ConsentStore } from './consent.ts';
import type { PermissionSwitch } from './permission-switch.ts';

/** Fills in the texts and shows the current choice with the buttons that apply to it. */
export async function mountConsentPage(
  doc: Document,
  store: ConsentStore,
  options: Readonly<Record<'chatgpt' | 'notify', PermissionSwitch>>,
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
    for (const name of Object.keys(options)) get(name).hidden = choice !== true;
  };
  const choose = (choice: boolean) => (): void => {
    void store.set(choice).then(() => show(choice));
  };
  get('agree').addEventListener('click', choose(true));
  get('decline').addEventListener('click', choose(false));
  get('withdraw').addEventListener('click', choose(false));
  store.onChange(show);

  /** Elements and texts of a switch are named after it: chatgpt, chatgptStatus, chatgptOn, chatgptOff. */
  const mountSwitch = async (name: string, option: PermissionSwitch): Promise<void> => {
    const showSwitch = async (): Promise<void> => {
      const on = await option.isOn().catch(() => false);
      get(`${name}Status`).textContent = i18n.text(`${name}Status${on ? 'On' : 'Off'}`);
      get(`${name}On`).hidden = on;
      get(`${name}Off`).hidden = !on;
    };
    const switchTo = (change: () => Promise<unknown>) => (): void => {
      void change().catch(() => undefined).then(showSwitch);
    };
    get(`${name}On`).addEventListener('click', switchTo(() => option.turnOn()));
    get(`${name}Off`).addEventListener('click', switchTo(() => option.turnOff()));
    option.onChange(() => void showSwitch());
    await showSwitch();
  };
  for (const [name, option] of Object.entries(options)) await mountSwitch(name, option);
  show(await store.get().catch(() => undefined));
}
