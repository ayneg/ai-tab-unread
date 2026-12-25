import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runWithConsent, type ConsentStore } from '../src/consent/consent.ts';
import { mountConsentPage } from '../src/consent/page.ts';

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

const messages = (lang: string): Record<string, { message: string }> =>
  JSON.parse(readFileSync(`public/_locales/${lang}/messages.json`, 'utf8')) as Record<string, { message: string }>;

describe('consent page', () => {
  const visible = (): string[] => ['agree', 'decline', 'withdraw'].filter((id) => !document.getElementById(id)?.hidden);
  const mount = async (store: ConsentStore, lang = 'en'): Promise<void> => {
    const html = readFileSync('public/consent.html', 'utf8');
    document.body.innerHTML = /<body>([\s\S]*?)<script/.exec(html)?.[1] ?? '';
    const texts = messages(lang);
    await mountConsentPage(document, store, { text: (k) => texts[k]?.message ?? '', language: lang });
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

  it.each(['en', 'ja'])('has every text in %s', async (lang) => {
    await mount(fakeStore(), lang);
    for (const el of document.querySelectorAll('[data-text]')) expect(el.textContent).not.toBe('');
    expect(Object.keys(messages(lang))).toEqual(Object.keys(messages('en')));
    expect(document.documentElement.lang).toBe(lang);
  });
});
