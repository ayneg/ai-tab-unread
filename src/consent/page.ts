import type { ConsentStore } from './consent.ts';
import type { PermissionSwitch } from './permission-switch.ts';

/**
 * Fills in the texts and shows the current choice with the buttons that apply
 * to it. Before the user has agreed, each option is a box to tick, so that one
 * button and one question from Chrome set everything up; afterwards it has
 * buttons of its own.
 */
export async function mountConsentPage(
  doc: Document,
  store: ConsentStore,
  options: Readonly<Record<'chatgpt' | 'notify', PermissionSwitch>>,
  ask: (needs: readonly PermissionSwitch['needs'][]) => Promise<unknown>,
  i18n: { text: (key: string) => string; language: string },
): Promise<void> {
  doc.documentElement.lang = i18n.language;
  for (const el of doc.querySelectorAll<HTMLElement>('[data-text]')) el.textContent = i18n.text(el.dataset.text ?? '');

  const get = (id: string): HTMLElement => {
    const el = doc.getElementById(id);
    if (!el) throw new Error(`missing #${id}`);
    return el;
  };
  const box = (name: string): HTMLInputElement => get(`${name}Box`) as HTMLInputElement;
  const show = (choice: boolean | undefined): void => {
    get('heading').textContent = choice === true ? 'AI Tab Unread' : i18n.text('consentTitle');
    get('status').textContent = i18n.text(choice === undefined ? 'statusUndecided' : choice ? 'statusOn' : 'statusOff');
    get('agree').hidden = choice === true;
    get('decline').hidden = choice !== undefined;
    get('withdraw').hidden = choice !== true;
    get('reload').hidden = choice !== true;
    get('unread').hidden = choice !== true;
    // In full until the user has agreed, one click away afterwards.
    (get('about') as HTMLDetailsElement).open = choice !== true;
    for (const name of Object.keys(options)) {
      get(`${name}Choice`).hidden = choice === true;
      get(`${name}Switch`).hidden = choice !== true;
    }
  };
  const choose = (choice: boolean) => (): void => {
    void store.set(choice).then(() => show(choice));
  };
  get('agree').addEventListener('click', () => {
    const ticked = Object.entries(options).filter(([name]) => box(name).checked);
    // Both right away: Chrome allows the question only during the click, and
    // the agreement does not depend on the answer to it.
    if (ticked.length > 0) void ask(ticked.map(([, option]) => option.needs)).catch(() => undefined).then(refresh);
    choose(true)();
    for (const name of Object.keys(options)) box(name).checked = false;
  });
  get('decline').addEventListener('click', choose(false));
  get('withdraw').addEventListener('click', choose(false));
  store.onChange(show);

  /** Elements and texts of an option are named after it: chatgptStatus, chatgptOn, ... */
  const refresh = async (): Promise<void> => {
    for (const [name, option] of Object.entries(options)) {
      const on = await option.isOn().catch(() => false);
      get(`${name}Status`).textContent = i18n.text(`${name}Status${on ? 'On' : 'Off'}`);
      get(`${name}On`).hidden = on;
      get(`${name}Off`).hidden = !on;
    }
  };
  for (const [name, option] of Object.entries(options)) {
    get(`${name}On`).addEventListener('click', () => void ask([option.needs]).catch(() => undefined).then(refresh));
    get(`${name}Off`).addEventListener('click', () => void option.turnOff().catch(() => undefined).then(refresh));
    option.onChange(() => void refresh());
  }
  await refresh();
  show(await store.get().catch(() => undefined));
}
