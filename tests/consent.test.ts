import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runWithConsent, type ConsentStore } from '../src/consent/consent.ts';
import { mountConsentPage } from '../src/consent/page.ts';
import type { PermissionSwitch } from '../src/consent/permission-switch.ts';

function fakeStore(initial?: boolean): ConsentStore & { value: boolean | undefined } {
  const listeners: ((agreed: boolean | undefined) => void)[] = [];
  return {
    value: initial,
    get() {
      return Promise.resolve(this.value);
    },
    set(agreed) {
      this.value = agreed;
      for (const l of listeners) l(agreed);
      return Promise.resolve();
    },
    onChange: (l) => void listeners.push(l),
  };
}

describe('runWithConsent', () => {
  const stop = vi.fn();
  const start = vi.fn(() => stop);
  beforeEach(() => void vi.clearAllMocks());

  it.each([undefined, false])('does not start when the choice is %s', async (choice) => {
    await runWithConsent(fakeStore(choice), start);
    expect(start).not.toHaveBeenCalled();
  });

  it('does not start when the choice cannot be read', async () => {
    await runWithConsent({ ...fakeStore(true), get: () => Promise.reject(new Error('unavailable')) }, start);
    expect(start).not.toHaveBeenCalled();
  });

  it('starts once on agreement, stops on withdrawal, starts again', async () => {
    const store = fakeStore();
    await runWithConsent(store, start);
    await store.set(true);
    await store.set(true);
    expect(start).toHaveBeenCalledTimes(1);
    await store.set(false);
    expect(stop).toHaveBeenCalledTimes(1);
    await store.set(true);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('a withdrawal during the first read wins over the older value', async () => {
    const store = fakeStore(true);
    let finish: (choice: boolean) => void = () => undefined;
    const running = runWithConsent({ ...store, get: () => new Promise((r) => (finish = r)) }, start);
    await store.set(false);
    finish(true);
    await running;
    expect(start).not.toHaveBeenCalled();
  });
});

/** `answer`: what the user says when Chrome asks. */
function fakeSwitch(answer = true): PermissionSwitch & { on: boolean; asked: number } {
  const listeners: (() => void)[] = [];
  return {
    on: false,
    asked: 0,
    isOn() {
      return Promise.resolve(this.on);
    },
    turnOn() {
      this.asked++;
      this.on = answer;
      return Promise.resolve();
    },
    turnOff() {
      this.on = false;
      for (const l of listeners) l();
      return Promise.resolve();
    },
    onChange: (l) => void listeners.push(l),
  };
}

const messages = (lang: string): Record<string, { message: string }> =>
  JSON.parse(readFileSync(`public/_locales/${lang}/messages.json`, 'utf8')) as Record<string, { message: string }>;

describe('consent page', () => {
  const visible = (): string[] => ['agree', 'decline', 'withdraw'].filter((id) => !document.getElementById(id)?.hidden);
  const mount = async (store: ConsentStore, lang = 'en', notifications = fakeSwitch(), chatgpt = fakeSwitch()): Promise<void> => {
    const html = readFileSync('public/consent.html', 'utf8');
    document.body.innerHTML = /<body>([\s\S]*?)<script/.exec(html)?.[1] ?? '';
    const texts = messages(lang);
    await mountConsentPage(document, store, { chatgpt, notify: notifications }, { text: (k) => texts[k]?.message ?? '', language: lang });
  };
  const click = async (id: string): Promise<void> => {
    document.getElementById(id)?.click();
    await Promise.resolve();
  };

  it('offers both choices, stores nothing by itself', async () => {
    const store = fakeStore();
    await mount(store);
    expect(visible()).toEqual(['agree', 'decline']);
    expect(store.value).toBeUndefined();
  });

  it('agree, withdraw, agree again', async () => {
    const store = fakeStore();
    await mount(store);
    await click('agree');
    expect([store.value, visible()]).toEqual([true, ['withdraw']]);
    await click('withdraw');
    expect([store.value, visible()]).toEqual([false, ['agree']]);
    await click('agree');
    expect(store.value).toBe(true);
  });

  it('decline is remembered and can be changed', async () => {
    const store = fakeStore();
    await mount(store);
    await click('decline');
    expect([store.value, visible()]).toEqual([false, ['agree']]);
  });

  const hidden = (id: string): boolean => document.getElementById(id)?.hidden !== false;
  const settle = (): Promise<void> => new Promise((r) => setTimeout(r));

  it('notifications: offered only after consent, off and not asked for by themselves', async () => {
    const store = fakeStore();
    const notifications = fakeSwitch();
    await mount(store, 'en', notifications);
    expect(hidden('notify')).toBe(true);
    await click('agree');
    expect([hidden('notify'), hidden('notifyOn'), hidden('notifyOff')]).toEqual([false, false, true]);
    expect([notifications.on, notifications.asked]).toEqual([false, 0]);
  });

  it.each([true, false])('notifications: the user answers %s', async (answer) => {
    const store = fakeStore(true);
    const notifications = fakeSwitch(answer);
    await mount(store, 'en', notifications);
    await click('notifyOn');
    await settle();
    expect([notifications.asked, hidden('notifyOn'), hidden('notifyOff')]).toEqual([1, answer, !answer]);
    expect(store.value).toBe(true); // the dots do not depend on it
    await click('notifyOff');
    await settle();
    expect([notifications.on, hidden('notifyOn')]).toEqual([false, false]);
  });

  it('ChatGPT and notifications are separate choices', async () => {
    const [notify, chatgpt] = [fakeSwitch(), fakeSwitch()];
    await mount(fakeStore(true), 'en', notify, chatgpt);
    expect([hidden('chatgpt'), chatgpt.on, chatgpt.asked]).toEqual([false, false, 0]);
    await click('chatgptOn');
    await settle();
    expect([chatgpt.on, notify.on, hidden('chatgptOff'), hidden('notifyOff')]).toEqual([true, false, false, true]);
  });

  it.each(['en', 'ja'])('has every text in %s', async (lang) => {
    await mount(fakeStore(), lang);
    for (const el of document.querySelectorAll('[data-text]')) expect(el.textContent).not.toBe('');
    expect(Object.keys(messages(lang))).toEqual(Object.keys(messages('en')));
    expect(document.documentElement.lang).toBe(lang);
  });
});
