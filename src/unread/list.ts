/**
 * The list of unread conversations on the extension's page.
 *
 * An entry holds no address or name, so the open tabs are asked which
 * conversation they show. What they answer stays on this page.
 */

import type { Described } from '../notify/messages.ts';

export interface OpenTab extends Described {
  tabId: number;
}
export interface ListDeps {
  /** Ids of the unread conversations, newest first. */
  unread(): Promise<string[]>;
  /** The tabs that answer. */
  tabs(): Promise<OpenTab[]>;
  /** Goes to the tab, unless another conversation is open there by now. */
  go(tab: OpenTab): Promise<boolean>;
  remove(ids: string[]): Promise<void>;
  onChange(listener: () => void): void;
}

export async function mountUnreadList(doc: Document, deps: ListDeps, text: (key: string) => string): Promise<void> {
  const get = (id: string): HTMLElement => {
    const el = doc.getElementById(id);
    if (!el) throw new Error(`missing #${id}`);
    return el;
  };
  let rest: string[] = [];
  /** An older refresh that finishes late must not replace a newer one. */
  let epoch = 0;
  const refresh = async (): Promise<void> => {
    const mine = ++epoch;
    const [ids, tabs] = await Promise.all([deps.unread(), deps.tabs()]).catch((): [string[], OpenTab[]] => [[], []]);
    if (mine !== epoch) return;
    const items: HTMLElement[] = [];
    rest = [];
    for (const id of ids) {
      const tab = tabs.find((t) => t.id === id);
      if (!tab) {
        rest.push(id);
        continue;
      }
      const button = doc.createElement('button');
      button.type = 'button';
      const name = doc.createElement('strong');
      name.textContent = tab.name ?? tab.service;
      button.append(name);
      if (tab.name !== undefined) button.append(Object.assign(doc.createElement('span'), { textContent: tab.service }));
      button.addEventListener('click', () => void deps.go(tab).catch(() => false).then((gone) => (gone ? undefined : refresh())));
      const item = doc.createElement('li');
      item.append(button);
      items.push(item);
    }
    get('unreadList').replaceChildren(...items);
    get('unreadNone').hidden = ids.length > 0;
    get('unreadRest').hidden = rest.length === 0;
    get('unreadRestText').textContent = `${text('unreadRest')} ${rest.length}`;
  };
  // Only those that were counted on the screen.
  get('unreadClear').addEventListener('click', () => void deps.remove(rest).catch(() => undefined).then(refresh));
  deps.onChange(() => void refresh());
  await refresh();
}
