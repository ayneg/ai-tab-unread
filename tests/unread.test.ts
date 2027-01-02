import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialState, reduce, type TabState } from '../src/core/state-machine.ts';
import { chromeUnreadStore, isCurrent, MAX_AGE_MS, tidyUnread, type UnreadStore } from '../src/unread/store.ts';
import { UnreadSync } from '../src/unread/sync.ts';
import type { Observation } from '../src/core/types.ts';

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 5));

/** Shared by all tabs, like the extension's storage. */
function memoryStore(...ids: string[]): UnreadStore & { entries: Set<string>; writes: string[] } {
  const listeners = new Set<(id: string, unread: boolean) => void>();
  const entries = new Set(ids);
  const writes: string[] = [];
  const change = (id: string, unread: boolean): Promise<void> => {
    writes.push((unread ? '+' : '-') + id);
    if (entries.has(id) === unread && !unread) return Promise.resolve();
    if (unread) entries.add(id);
    else entries.delete(id);
    for (const l of [...listeners]) l(id, unread);
    return Promise.resolve();
  };
  return {
    entries,
    writes,
    idOf: (key) => Promise.resolve(`#${key}`),
    has: (id) => Promise.resolve(entries.has(id)),
    add: (id) => change(id, true),
    remove: (id) => change(id, false),
    onChange(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/** One tab: the real state machine and the real sync, without DOM. */
class Tab {
  state: TabState = initialState(false);
  readonly sync: UnreadSync;
  private at = 0;
  constructor(store: UnreadStore, private key: string | undefined, observed = false) {
    this.sync = new UnreadSync(store, (unread) => this.send({ type: 'mark', unread }));
    this.view(observed);
    this.see('IDLE');
  }
  private send(event: Parameters<typeof reduce>[1]): void {
    this.state = reduce(this.state, event);
    this.sync.update(this.state);
  }
  see(state: Observation['state'], key = this.key): void {
    this.key = key;
    this.at += 5000;
    const confidence = state === 'UNKNOWN' ? 'unknown' : 'observed';
    this.send({ type: 'observation', observation: { state, confidence, ...(key === undefined ? {} : { conversationKey: key }) }, at: this.at });
  }
  view(observed: boolean): void {
    this.send({ type: 'visibility', observed });
  }
  finishRun(): void {
    this.see('WORKING');
    this.see('IDLE');
  }
}

describe('unread marks across reloads', () => {
  it.each(['idOf', 'add'] as const)('consent withdrawn during %s, and given again -> the old mark is not kept', async (step) => {
    const store = memoryStore();
    const original = store[step];
    let go: () => void = () => undefined;
    const waiting = new Promise<void>((r) => (go = r));
    const tab = new Tab(store, 'a');
    await flush();
    store[step] = (async (value: string) => {
      await waiting;
      return original(value);
    }) as typeof original & UnreadStore['idOf'] & UnreadStore['add'];
    tab.finishRun();
    await flush();
    tab.sync.stop();
    store[step] = original as never;
    const again = new Tab(store, 'a'); // consent given again
    go();
    await flush();
    expect([...store.entries]).toEqual([]);
    expect(again.state.unread).toBe(false);
  });

  it('background completion is stored and restored once, without a new completion', async () => {
    const store = memoryStore();
    const tab = new Tab(store, 'a');
    tab.finishRun();
    await flush();
    expect([...store.entries]).toEqual(['#a']);
    tab.sync.stop(); // closed, reloaded or browser restarted: not viewed
    const again = new Tab(store, 'a');
    await flush();
    expect(again.state).toMatchObject({ unread: true, eventSeq: 0, runtime: 'IDLE' });
    expect(store.writes).toEqual(['+#a']); // restoring does not renew the entry
  });

  it('viewing deletes the entry; the next start shows nothing', async () => {
    const store = memoryStore('#a');
    const tab = new Tab(store, 'a');
    await flush();
    tab.view(true);
    tab.view(false);
    await flush();
    expect(tab.state.unread).toBe(false);
    expect(store.entries.size).toBe(0);
    const again = new Tab(store, 'a');
    await flush();
    expect(again.state.unread).toBe(false);
  });

  it('a tab opened in front counts as viewed and is never red', async () => {
    const store = memoryStore('#a');
    const tab = new Tab(store, 'a', true);
    await flush();
    expect(tab.state.unread).toBe(false);
    expect(store.entries.size).toBe(0);
  });

  it('viewed while the entry is still being looked up -> stays cleared', async () => {
    const store = memoryStore('#a');
    let answer: (found: boolean) => void = () => undefined;
    const tab = new Tab({ ...store, has: () => new Promise((r) => (answer = r)) }, 'a');
    await flush();
    tab.view(true);
    tab.view(false);
    answer(true);
    await flush();
    expect(tab.state.unread).toBe(false);
    expect(store.entries.size).toBe(0);
  });

  it('viewed in another tab while the entry is still being looked up -> not red', async () => {
    const store = memoryStore('#a');
    let answer: (found: boolean) => void = () => undefined;
    const tab = new Tab({ ...store, has: () => new Promise((r) => (answer = r)) }, 'a');
    await flush();
    await store.remove('#a');
    answer(true);
    await flush();
    expect(tab.state.unread).toBe(false);
  });

  it('completion watched by the user, or an end that was not observed, stores nothing', async () => {
    const store = memoryStore();
    new Tab(store, 'a', true).finishRun();
    const unknown = new Tab(store, 'b');
    unknown.see('WORKING');
    unknown.see('UNKNOWN');
    unknown.see('IDLE');
    new Tab(store, 'c'); // finished while Chrome was closed: only IDLE is seen
    await flush();
    expect(store.entries.size).toBe(0);
  });

  it('green is not stored: restored red, then the current state after viewing', async () => {
    const store = memoryStore('#a');
    const tab = new Tab(store, 'a');
    await flush();
    tab.see('WORKING');
    expect(tab.state.unread).toBe(true);
    tab.view(true);
    expect(tab.state).toMatchObject({ unread: false, runtime: 'WORKING' });
  });

  it('two tabs of one conversation: viewing one clears the other, other conversations stay', async () => {
    const store = memoryStore('#a', '#b');
    const [a1, a2, b] = [new Tab(store, 'a'), new Tab(store, 'a'), new Tab(store, 'b')];
    await flush();
    expect([a1.state.unread, a2.state.unread, b.state.unread]).toEqual([true, true, true]);
    a1.view(true);
    await flush();
    expect([a1.state.unread, a2.state.unread, b.state.unread]).toEqual([false, false, true]);
    expect([...store.entries]).toEqual(['#b']);
  });

  it('completion watched in one tab is not left unread by its hidden twin', async () => {
    const store = memoryStore();
    const front = new Tab(store, 'a', true);
    const hidden = new Tab(store, 'a');
    await flush();
    front.finishRun();
    hidden.finishRun();
    await flush();
    expect([front.state.unread, hidden.state.unread, store.entries.size]).toEqual([false, false, 0]);
  });

  it('SPA: the mark stays with its conversation', async () => {
    const store = memoryStore();
    const tab = new Tab(store, 'a');
    tab.finishRun();
    tab.see('IDLE', 'b');
    await flush();
    expect(tab.state.unread).toBe(false);
    tab.see('IDLE', 'a');
    await flush();
    expect(tab.state.unread).toBe(true);
  });

  it('SPA: leaving during the lookup does not mark the next conversation', async () => {
    const store = memoryStore('#a');
    const tab = new Tab(store, 'a');
    tab.see('IDLE', 'b');
    await flush();
    expect(tab.state.unread).toBe(false);
    expect([...store.entries]).toEqual(['#a']);
  });

  it('a new chat finished before it had an id is stored once it gets one', async () => {
    const store = memoryStore();
    const tab = new Tab(store, undefined);
    tab.finishRun();
    await flush();
    expect(store.entries.size).toBe(0);
    tab.see('IDLE', 'new');
    await flush();
    expect(tab.state.unread).toBe(true);
    expect([...store.entries]).toEqual(['#new']);
  });

  it('failing storage: the dot still works in this tab', async () => {
    const fail = (): Promise<never> => Promise.reject(new Error('unavailable'));
    const tab = new Tab({ ...memoryStore(), has: fail, add: fail, remove: fail }, 'a');
    tab.finishRun();
    await flush();
    expect(tab.state).toMatchObject({ unread: true, eventSeq: 1 });
    tab.view(true);
    await flush();
    expect(tab.state.unread).toBe(false);
  });

  it('a stopped tab neither writes nor deletes', async () => {
    const store = memoryStore('#a');
    const tab = new Tab(store, 'a');
    await flush();
    tab.sync.stop();
    tab.view(true);
    await flush();
    expect(store.writes).toEqual([]);
  });
});

describe('chrome storage', () => {
  let data: Record<string, unknown>;
  beforeEach(() => {
    data = { consent: 4 };
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: (key: string | null) => Promise.resolve(key === null ? { ...data } : key in data ? { [key]: data[key] } : {}),
          set: (items: object) => Promise.resolve(void Object.assign(data, items)),
          remove: (keys: string | string[]) => Promise.resolve([keys].flat().forEach((k) => Reflect.deleteProperty(data, k))),
        },
      },
    });
  });
  afterEach(() => void vi.unstubAllGlobals());
  const entries = (): string[] => Object.keys(data).filter((k) => k !== 'consent');

  it('stores only a hash and a time', async () => {
    const id = await chromeUnreadStore.idOf('claude-code:session_SECRET');
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(id).not.toBe(await chromeUnreadStore.idOf('claude-chat:session_SECRET'));
    await chromeUnreadStore.add(id);
    expect(await chromeUnreadStore.has(id)).toBe(true);
    expect(entries()).toEqual([`unread:${id}`]);
    expect(JSON.stringify(data)).not.toMatch(/SECRET|claude/);
    await chromeUnreadStore.remove(id);
    expect(entries()).toEqual([]);
  });

  it.each([false, undefined, true, 2])('nothing stays when consent is %s (true, 2 = agreed to an older text)', async (consent) => {
    data.consent = consent;
    await chromeUnreadStore.add('x');
    expect(entries()).toEqual([]);
    data['unread:y'] = Date.now();
    await tidyUnread(false);
    expect(entries()).toEqual([]);
  });

  it('old, future and damaged entries do not count and are deleted', async () => {
    const now = Date.now();
    const bad = [now - MAX_AGE_MS, now + 3 * 86_400_000, 'text', null, true, NaN, {}];
    for (const value of bad) expect(isCurrent(value, now)).toBe(false);
    bad.forEach((value, i) => (data[`unread:${i}`] = value));
    data['unread:ok'] = now - 1000;
    expect(await chromeUnreadStore.has('0')).toBe(false);
    await tidyUnread(true);
    expect(entries()).toEqual(['unread:ok']);
    expect(data.consent).toBe(4);
  });
});
