import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TabController } from '../src/core/controller.ts';
import { createDomAdapter } from '../src/adapters/dom-adapter.ts';
import type { Indicator } from '../src/core/state-machine.ts';
import { cursorProjects } from '../src/adapters/sites.ts';
import * as fx from './fixtures/dom.ts';

const adapter = createDomAdapter({
  id: 'test',
  matches: () => true,
  conversationKey: () => 'k',
  workingSelectors: ['button[aria-label="Stop response"]'],
  idleSelectors: ['[contenteditable="true"]'],
});

function setObserved(visible: boolean, focused: boolean): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (visible ? 'visible' : 'hidden') });
  vi.spyOn(document, 'hasFocus').mockReturnValue(focused);
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Every observed phase counts at once; loading guards have their own tests. */
const timing = { settleMs: 0, confirmMs: 0 };

describe('TabController (integration, artificial DOM)', () => {
  let calls: Indicator[];
  let controller: TabController;
  const favicon = { setIndicator: async (i: Indicator) => void calls.push(i), dispose: () => undefined };

  beforeEach(() => {
    calls = [];
    document.body.innerHTML = fx.composerIdle;
    setObserved(true, true);
    controller = new TabController({ win: window, adapter, favicon, debounceMs: 10, timing });
    controller.start();
  });
  afterEach(() => {
    controller.stop();
    vi.restoreAllMocks();
  });

  const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 40));

  it('background completion -> unread mark; viewing clears it', async () => {
    document.body.innerHTML = fx.claudeStreaming;
    await settle();
    expect(controller.snapshot.runtime).toBe('WORKING');
    setObserved(false, false);
    document.body.innerHTML = fx.composerIdle;
    await settle();
    expect(controller.snapshot.unread).toBe(true);
    expect(calls).toEqual(['working', 'unread']);
    setObserved(true, true);
    expect(controller.snapshot.unread).toBe(false);
    expect(calls).toEqual(['working', 'unread', 'none']);
  });

  it('visible but window unfocused (other window in front) is NOT read', async () => {
    document.body.innerHTML = fx.claudeStreaming;
    await settle();
    setObserved(true, false);
    document.body.innerHTML = fx.composerIdle;
    await settle();
    expect(controller.snapshot.unread).toBe(true);
    window.dispatchEvent(new Event('blur'));
    expect(controller.snapshot.unread).toBe(true);
  });

  it('completion while viewed: no mark', async () => {
    document.body.innerHTML = fx.claudeStreaming;
    await settle();
    document.body.innerHTML = fx.composerIdle;
    await settle();
    expect(controller.snapshot.eventSeq).toBe(1);
    expect(calls).toEqual(['working', 'none']);
  });

  it('debounces bursts of mutations into one read', async () => {
    const spy = vi.spyOn(adapter, 'read');
    for (let i = 0; i < 20; i++) document.body.appendChild(document.createElement('span'));
    await settle();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('sees WORKING during continuous streaming mutations (no debounce starvation)', async () => {
    controller.stop();
    document.body.innerHTML = fx.composerIdle;
    controller = new TabController({ win: window, adapter, favicon, debounceMs: 40, maxWaitMs: 100, timing });
    controller.start();
    setObserved(false, false);
    document.body.innerHTML = fx.claudeStreaming;
    // Tokens arrive faster than the debounce interval for the whole run.
    for (let i = 0; i < 30; i++) {
      document.body.appendChild(document.createElement('span'));
      await new Promise((r) => setTimeout(r, 10));
    }
    document.body.innerHTML = fx.composerIdle;
    await new Promise((r) => setTimeout(r, 150));
    expect(controller.snapshot.eventSeq).toBe(1);
    expect(controller.snapshot.unread).toBe(true);
  });

  it('completion seen just before leaving (read still pending) is not marked', async () => {
    document.body.innerHTML = fx.claudeStreaming;
    await settle();
    document.body.innerHTML = fx.composerIdle;
    await Promise.resolve(); // mutation delivered, debounced read not yet run
    setObserved(false, false);
    await settle();
    expect(controller.snapshot.eventSeq).toBe(1);
    expect(controller.snapshot.unread).toBe(false);
    expect(calls).toEqual(['working', 'none']);
  });

  it('notices a run that only toggles aria-busy', async () => {
    controller.stop();
    document.body.innerHTML = fx.codeWeb(false, false);
    const busyAdapter = createDomAdapter({
      id: 'busy',
      matches: () => true,
      conversationKey: () => 'k',
      workingSelectors: ['[aria-busy="true"]'],
      idleSelectors: ['textarea'],
    });
    controller = new TabController({ win: window, adapter: busyAdapter, favicon, debounceMs: 10, timing });
    controller.start();
    setObserved(false, false);
    const el = document.querySelector('[aria-busy]');
    el?.setAttribute('aria-busy', 'true');
    await settle();
    el?.setAttribute('aria-busy', 'false');
    await settle();
    expect(controller.snapshot.unread).toBe(true);
  });

  it('page busy while loading -> no indicator; a quiet long run is confirmed by timer', async () => {
    controller.stop();
    document.body.innerHTML = fx.claudeStreaming;
    controller = new TabController({
      win: window, adapter, favicon, debounceMs: 10, timing: { settleMs: 1000, confirmMs: 100 },
    });
    controller.start();
    await settle();
    expect(calls).toEqual([]);
    await new Promise((r) => setTimeout(r, 120)); // no DOM mutation in between
    expect(calls).toEqual(['working']);
  });
});

describe('Cursor Projects: parent and children (real adapter, artificial DOM)', () => {
  let calls: Indicator[];
  let controller: TabController;
  let href: string;
  const favicon = { setIndicator: async (i: Indicator) => void calls.push(i), dispose: () => undefined };
  const show = async (o: Parameters<typeof fx.cursorProject>[0], ms: number): Promise<void> => {
    document.body.innerHTML = fx.cursorProject(o);
    await vi.advanceTimersByTimeAsync(ms);
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    calls = [];
    href = 'https://cursor.com/projects/p1';
    document.body.innerHTML = fx.cursorProject();
    setObserved(true, true);
    const win = new Proxy(window, {
      get: (t, k) => {
        if (k === 'location') return { href };
        const v: unknown = Reflect.get(t, k, t);
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });
    controller = new TabController({ win, adapter: cursorProjects, favicon });
    controller.start();
    await vi.advanceTimersByTimeAsync(3000);
  });
  afterEach(() => {
    controller.stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('children finish one after another in the background: green until the last, then one red', async () => {
    await show({ running: 3 }, 1000);
    setObserved(false, false);
    await show({ running: 2 }, 8000);
    await show({ running: 1 }, 8000);
    expect(calls).toEqual(['working']);
    await show({}, 4000);
    expect(calls).toEqual(['working']);
    await show({}, 2000); // the page changing meanwhile does not restart the wait
    expect(calls).toEqual(['working', 'unread']);
    expect(controller.snapshot.eventSeq).toBe(1);
    setObserved(true, true);
    expect(calls).toEqual(['working', 'unread', 'none']);
  });

  it('handover parent -> child -> parent with short gaps: no red in between', async () => {
    await show({ stop: '停止' }, 1000);
    setObserved(false, false);
    await show({}, 3000);
    await show({ running: 1 }, 6000);
    await show({}, 3000);
    await show({ stop: 'Stop' }, 6000);
    expect(calls).toEqual(['working']);
    await show({}, 6000);
    expect(calls).toEqual(['working', 'unread']);
  });

  it('red stays while a child starts again, until the tab is viewed', async () => {
    await show({ running: 1 }, 1000);
    setObserved(false, false);
    await show({}, 6000);
    await show({ running: 1 }, 6000);
    expect(calls).toEqual(['working', 'unread']);
    setObserved(true, true);
    expect(calls).toEqual(['working', 'unread', 'working']);
  });

  it('end seen by the user, who leaves during the wait: no red; work resumed later still counts', async () => {
    await show({ running: 1 }, 1000);
    await show({}, 1000);
    setObserved(false, false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toEqual(['working', 'none']);
    await show({ running: 1 }, 1000);
    await show({}, 6000);
    expect(calls).toEqual(['working', 'none', 'working', 'unread']);
  });

  it('unknown state drops the run: no green, no red', async () => {
    await show({ running: 1 }, 1000);
    setObserved(false, false);
    await show({}, 1000);
    await show({ composer: false }, 1000);
    await show({}, 20_000);
    expect(calls).toEqual(['working', 'none']);
  });

  it("SPA: a worker's page keeps the project, another project does not inherit the run", async () => {
    await show({ running: 2 }, 1000);
    href = 'https://cursor.com/projects/p1/bc-2';
    await show({ running: 1 }, 1000);
    expect(calls).toEqual(['working']);
    setObserved(false, false);
    href = 'https://cursor.com/projects/p1';
    await show({}, 1000);
    href = 'https://cursor.com/projects/p2';
    await show({}, 20_000);
    expect(calls).toEqual(['working', 'none']);
  });

  it('a page that looks busy for 8 s while loading is not turned into a run by the wait', async () => {
    controller.stop();
    calls = [];
    document.body.innerHTML = fx.cursorProject({ running: 1 });
    setObserved(false, false);
    controller = new TabController({ win: window, adapter: { ...cursorProjects, read: (d) => cursorProjects.read(d, new URL(href)), matches: () => true }, favicon });
    controller.start();
    await vi.advanceTimersByTimeAsync(8000);
    await show({}, 20_000);
    expect(calls).toEqual([]);
  });
});
