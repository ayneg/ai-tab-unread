import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { asSettings, type NotifySettings } from '../src/notify/settings.ts';
import { mountNotifySettings } from '../src/notify/settings-page.ts';
import { mountUnreadList, type ListDeps, type OpenTab } from '../src/unread/list.ts';

const settle = (): Promise<void> => new Promise((r) => setTimeout(r));
const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
beforeEach(() => {
  document.body.innerHTML = /<body>([\s\S]*?)<script/.exec(readFileSync('public/consent.html', 'utf8'))?.[1] ?? '';
});

describe('list of unread conversations', () => {
  let ids: string[];
  let tabs: OpenTab[];
  let changed: () => void;
  let deps: ListDeps;
  const rows = (): (string | null)[][] => [...document.querySelectorAll('#unreadList button')].map((b) => [...b.children].map((c) => c.textContent));
  const mount = (): Promise<void> => mountUnreadList(document, deps, (key) => key);
  beforeEach(() => {
    ids = ['n', 'x', 'm', 'y'];
    tabs = [
      { tabId: 1, id: 'm', service: 'Cursor' },
      { tabId: 2, id: 'n', service: 'Claude', name: '<b>Name</b>' },
      { tabId: 3, id: 'n', service: 'Claude', name: 'twin' },
      { tabId: 4, id: 'read', service: 'Claude' },
    ];
    deps = {
      unread: () => Promise.resolve(ids),
      tabs: () => Promise.resolve(tabs),
      go: vi.fn(() => Promise.resolve(true)),
      remove: vi.fn((gone: string[]) => Promise.resolve(void (ids = ids.filter((id) => !gone.includes(id))))),
      onChange: (l) => void (changed = l),
    };
  });

  it('newest first, one row per conversation, names as plain text; the rest is counted', async () => {
    await mount();
    expect(rows()).toEqual([['<b>Name</b>', 'Claude'], ['Cursor']]);
    expect([el('unreadRest').hidden, el('unreadRestText').textContent, el('unreadNone').hidden]).toEqual([false, 'unreadRest 2', true]);
  });

  it('a click goes to the tab; if it has moved on, the list is read again', async () => {
    await mount();
    document.querySelector<HTMLElement>('#unreadList button')?.click();
    expect(deps.go).toHaveBeenCalledWith(tabs[1]);
    deps.go = () => Promise.resolve(false);
    tabs = [];
    document.querySelector<HTMLElement>('#unreadList button')?.click();
    await settle();
    expect([rows(), el('unreadRestText').textContent]).toEqual([[], 'unreadRest 4']);
  });

  it('marking the rest as read leaves the listed ones alone', async () => {
    await mount();
    ids = [...ids, 'new']; // not on the screen yet
    el('unreadClear').click();
    await settle();
    expect(deps.remove).toHaveBeenCalledWith(['x', 'y']);
    expect(ids).toEqual(['n', 'm', 'new']);
  });

  it('follows changes, a late older answer does not win', async () => {
    await mount();
    let late: (ids: string[]) => void = () => undefined;
    deps.unread = () => new Promise((r) => (late = r));
    changed();
    deps.unread = () => Promise.resolve([]);
    changed();
    await settle();
    late(['n']);
    await settle();
    expect([rows(), el('unreadNone').hidden, el('unreadRest').hidden]).toEqual([[], false, true]);
  });
});

describe('notification settings', () => {
  let stored: unknown;
  let changed: (() => void)[];
  let on: boolean;
  const mount = (): Promise<void> =>
    mountNotifySettings(
      document,
      { get: () => Promise.resolve(asSettings(stored)), set: (s: NotifySettings) => Promise.resolve(void (stored = s)), onChange: (l) => void changed.push(l) },
      { isOn: () => Promise.resolve(on), onChange: (l) => void changed.push(l) },
    );
  beforeEach(() => void ([stored, changed, on] = [undefined, [], true]));

  it('there only while notifications are on; nothing is stored by itself', async () => {
    on = false;
    await mount();
    expect(el('notifySettings').hidden).toBe(true);
    on = true;
    for (const l of changed) l();
    await settle();
    expect([el('notifySettings').hidden, stored]).toEqual([false, undefined]);
    expect([el<HTMLInputElement>('notifyNames').checked, el<HTMLSelectElement>('notifyCursor').value]).toEqual([true, 'extension']);
  });

  it('each service on its own', async () => {
    await mount();
    el<HTMLSelectElement>('notifyCursor').value = 'site';
    el('notifyCursor').dispatchEvent(new Event('change'));
    el<HTMLInputElement>('notifyNames').checked = false;
    el('notifyNames').dispatchEvent(new Event('change'));
    expect(stored).toEqual({ names: false, modes: { Claude: 'extension', Cursor: 'site', ChatGPT: 'extension' } });
  });

  it('damaged settings fall back one by one', () => {
    expect(asSettings({ names: 1, modes: { Claude: 'x', ChatGPT: 'off' } })).toEqual({ names: true, modes: { Claude: 'extension', Cursor: 'extension', ChatGPT: 'off' } });
    for (const v of [null, 'x', { modes: null }]) expect(asSettings(v)).toEqual(asSettings(undefined));
  });
});
