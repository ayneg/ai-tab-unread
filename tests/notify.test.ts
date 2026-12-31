import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isCompleted, isIsOpen, type Completed } from '../src/notify/messages.ts';
import { Notifier, TWIN_MS, type NotifierDeps, type Records } from '../src/notify/notifier.ts';
import { asSettings } from '../src/notify/settings.ts';
import { CompletionReporter } from '../src/notify/reporter.ts';
import { initialState, reduce, type TabEvent, type TabState } from '../src/core/state-machine.ts';

const A = 'a'.repeat(32);
const B = 'b'.repeat(32);

describe('CompletionReporter', () => {
  let sent: Completed[];
  let state: TabState;
  let reporter: CompletionReporter;
  let at: number;
  const send = (event: TabEvent): void => {
    state = reduce(state, event);
    reporter.update(state);
  };
  const see = (s: 'IDLE' | 'WORKING' | 'WAITING' | 'UNKNOWN', key: string | undefined = 'k'): void => {
    at += 5000;
    vi.advanceTimersByTime(5000);
    send({ type: 'observation', at, observation: { state: s, confidence: s === 'UNKNOWN' ? 'unknown' : 'observed', ...(key ? { conversationKey: key } : {}) } });
  };
  const run = (key?: string): void => {
    see('WORKING', key);
    see('IDLE', key);
  };
  const wait = (): Promise<unknown> => vi.advanceTimersByTimeAsync(1500);

  beforeEach(() => {
    vi.useFakeTimers();
    [sent, state, at] = [[], initialState(false), 0];
    reporter = new CompletionReporter((key) => Promise.resolve(`#${key}`), (m) => Promise.resolve(sent.push(m)));
    see('IDLE');
  });
  afterEach(() => void vi.useRealTimers());

  it('one report per background completion, also while still red', async () => {
    run();
    const endedAt = Date.now();
    await wait();
    expect(sent).toEqual([{ type: 'completed', startedAt: endedAt - 5000, endedAt, id: '#k' }]);
    see('WORKING');
    see('IDLE');
    await wait();
    see('IDLE'); // redraw
    await wait();
    expect(sent).toHaveLength(2);
    expect(sent[1]?.startedAt).toBeGreaterThan(endedAt);
  });

  it('waiting for the user -> none; the whole run is reported once when it ends', async () => {
    see('WORKING');
    const startedAt = Date.now();
    see('WAITING');
    await wait();
    see('WORKING');
    see('WAITING');
    await wait();
    expect(sent).toEqual([]);
    see('WORKING');
    see('IDLE');
    const endedAt = Date.now();
    await wait();
    expect(sent).toEqual([{ type: 'completed', startedAt, endedAt, id: '#k' }]);
  });

  it('the next run starts, or ends too, before the report -> each run with its own times', async () => {
    const step = (s: 'IDLE' | 'WORKING', ms: number): number => {
      vi.advanceTimersByTime(ms);
      at += ms;
      send({ type: 'observation', at, observation: { state: s, confidence: 'observed', conversationKey: 'k' } });
      return Date.now();
    };
    const times = [step('WORKING', 5000), step('IDLE', 5000), step('WORKING', 300), step('IDLE', 300), step('WORKING', 300)];
    await wait();
    expect(sent.map((m) => [m.startedAt, m.endedAt])).toEqual([times.slice(0, 2), times.slice(2, 4)]);
  });

  it('the clock is set back during the run -> still a valid report', async () => {
    see('WORKING');
    vi.setSystemTime(Date.now() - 3_600_000);
    see('IDLE');
    await wait();
    expect(sent.map((m) => m.endedAt - m.startedAt)).toEqual([5000]);
    expect(sent.every((m) => isCompleted({ ...m, id: A }))).toBe(true);
  });

  it.each<[string, () => void, () => void]>([
    ['consent withdrawn', () => reporter.stop(), () => undefined],
    ['viewed, and another run ended since', () => send({ type: 'visibility', observed: true }), () => (send({ type: 'visibility', observed: false }), run())],
  ])('%s while the id is being computed -> that end is not reported', async (_, happens, then) => {
    let finish: (id: string) => void = () => undefined;
    state = initialState(false);
    reporter = new CompletionReporter(() => new Promise((r) => (finish = r)), (m) => Promise.resolve(sent.push(m)));
    see('IDLE');
    run();
    await wait();
    const first = finish;
    happens();
    then();
    first(A);
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toEqual([]);
  });

  it('none for a watched end, an unclear page, a restored dot or IDLE alone', async () => {
    send({ type: 'visibility', observed: true });
    run();
    send({ type: 'visibility', observed: false });
    await wait();
    see('WORKING');
    see('UNKNOWN');
    see('IDLE');
    send({ type: 'mark', unread: true });
    see('IDLE');
    await wait();
    expect(sent).toEqual([]);
  });

  it.each<[string, () => void]>([
    ['viewed here', () => send({ type: 'visibility', observed: true })],
    ['viewed in another tab', () => send({ type: 'mark', unread: false })],
    ['another conversation opened', () => see('IDLE', 'other')],
    ['consent withdrawn', () => reporter.stop()],
  ])('none if %s right after the end', async (_, happens) => {
    run();
    happens();
    await wait();
    expect(sent).toEqual([]);
  });

  it('a new chat without an id is reported without one', async () => {
    state = initialState(false);
    reporter = new CompletionReporter((key) => Promise.resolve(`#${key}`), (m) => Promise.resolve(sent.push(m)));
    at += 5000;
    for (const s of ['IDLE', 'WORKING', 'IDLE'] as const) send({ type: 'observation', at: (at += 5000), observation: { state: s, confidence: 'observed' } });
    await wait();
    expect(sent).toEqual([{ type: 'completed', startedAt: Date.now() - 1500, endedAt: Date.now() - 1500 }]);
    expect(await reporter.currentId()).toBeUndefined();
  });
});

describe('Notifier', () => {
  let records: Records;
  let shown: string[];
  let focused: number[];
  let now: number;
  let deps: NotifierDeps;
  let open: (tabId: number, id?: string) => boolean;
  beforeEach(() => {
    [records, shown, focused, now, open] = [{}, [], [], 1_000_000, () => true];
    deps = {
      allowed: vi.fn(() => Promise.resolve(true)),
      settings: () => Promise.resolve(asSettings(undefined)),
      load: () => Promise.resolve(structuredClone(records)),
      save: (r) => Promise.resolve(void (records = r)),
      forget: () => Promise.resolve(void (records = {})),
      show: (id, service) => Promise.resolve(void shown.push(`${id} ${service}`)),
      clear: vi.fn(() => Promise.resolve()),
      ask: (tabId, { id }) => Promise.resolve(open(tabId, id)),
      focus: (tabId) => Promise.resolve(void focused.push(tabId)),
      now: () => now,
    };
  });
  /** A run from `start` to `end`, in s. A new Notifier each time: the worker may have been stopped in between. */
  const report = (tabId: number, [start, end]: [number, number], id: string | undefined = A, host = 'claude.ai', notifier = new Notifier(deps)): Promise<void> =>
    notifier.onMessage({ type: 'completed', startedAt: start * 1000, endedAt: end * 1000, ...(id ? { id } : {}) }, { tabId, host });

  it('the name is shown unless turned off, and never kept', async () => {
    const names: unknown[] = [];
    deps.show = (_, service, name) => Promise.resolve(void names.push([service, name]));
    const named = (end: number, name?: string): Promise<void> =>
      new Notifier(deps).onMessage({ type: 'completed', startedAt: end - 1, endedAt: end, id: A, ...(name === undefined ? {} : { name }) }, { tabId: 1, host: 'claude.ai' });
    await named(1000, 'Secret plan');
    await named(2000);
    deps.settings = () => Promise.resolve(asSettings({ names: false }));
    await named(3000, 'Secret plan');
    expect(names).toEqual([['Claude', 'Secret plan'], ['Claude', undefined], ['Claude', undefined]]);
    expect(JSON.stringify(records)).not.toContain('Secret');
    await named(4000, '');
    await named(5000, 'x'.repeat(81));
    expect(names).toHaveLength(3); // not from our own scripts
  });

  it.each(['site', 'off'])('a service set to "%s" is silent, the others are not', async (mode) => {
    deps.settings = () => Promise.resolve(asSettings({ modes: { Cursor: mode } }));
    await report(1, [10, 20], A, 'cursor.com');
    await report(2, [10, 20], B, 'claude.ai');
    expect(shown).toEqual(['tab-2 Claude']);
  });

  it('turned off for the service while the record is being saved -> not shown, records of the others stay', async () => {
    await report(2, [1, 2], B);
    const save = deps.save;
    deps.save = (r) => {
      deps.settings = () => Promise.resolve(asSettings({ modes: { Claude: 'off' } }));
      return save(r);
    };
    await report(1, [10, 20]);
    expect([shown, B in records]).toEqual([['tab-2 Claude'], true]);
  });

  it('two completions -> two notifications; a repeated report -> none', async () => {
    await report(1, [10, 20]);
    await report(1, [10, 20]);
    expect(shown).toEqual(['tab-1 Claude']);
    await report(1, [21, 30]);
    expect(shown).toHaveLength(2);
  });

  it('two tabs of one conversation -> once per run, whichever is first and however late the other is', async () => {
    const notifier = new Notifier(deps);
    await Promise.all([report(1, [10, 20], A, 'claude.ai', notifier), report(2, [11, 21], A, 'claude.ai', notifier)]);
    expect(shown).toHaveLength(1);
    await Promise.all([report(2, [30, 40], A, 'claude.ai', notifier), report(1, [31, 80], A, 'claude.ai', notifier)]);
    expect(shown).toEqual(['tab-1 Claude', 'tab-2 Claude']);
  });

  it('two runs that end shortly after each other in different tabs -> two', async () => {
    await report(1, [10, 20]);
    now += 5000;
    await report(2, [21, 25]);
    expect(shown).toEqual(['tab-1 Claude', 'tab-2 Claude']);
  });

  it.each<[string, number, [number, number]]>([
    ['the same report 91 s later', 91_000, [10, 20]],
    ['the same report a day later', 86_400_000, [10, 20]],
    ['an older run, reported late', 5000, [1, 9]],
  ])('%s -> none', async (_, later, times) => {
    await report(1, [10, 20]);
    now += later;
    await report(1, times);
    await report(2, times);
    expect(shown).toHaveLength(1);
  });

  it('a run that started and ended in the same millisecond, sent twice -> one', async () => {
    await report(1, [20, 20]);
    await report(1, [20, 20]);
    expect(shown).toHaveLength(1);
  });

  it('the clock was set back -> runs are announced', async () => {
    await report(1, [10, 20]);
    now = 15_000;
    await report(1, [10, 20]); // the old report again
    expect(shown).toHaveLength(1);
    await report(1, [12, 14]);
    expect(shown).toHaveLength(2);
  });

  it('a second tab that missed the gap between two runs is heard again after a while', async () => {
    await report(1, [10, 20]);
    now += TWIN_MS;
    await report(2, [11, 110]);
    expect(shown).toHaveLength(2);
  });

  it('other conversations are independent; services by host', async () => {
    await report(1, [10, 20], A);
    await report(2, [10, 20], B, 'www.cursor.com');
    await report(3, [10, 20], '');
    expect(shown).toEqual(['tab-1 Claude', 'tab-2 Cursor', 'tab-3 Claude']);
  });

  it('not allowed (consent or permission missing) -> nothing shown, nothing remembered', async () => {
    deps.allowed = () => Promise.resolve(false);
    await report(1, [10, 20]);
    expect([shown, records]).toEqual([[], {}]);
  });

  it('withdrawn while it is being shown -> removed again', async () => {
    vi.mocked(deps.allowed).mockResolvedValueOnce(true).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await report(1, [10, 20]);
    expect(deps.clear).toHaveBeenCalledWith('tab-1');
    expect(records).toEqual({});
  });

  it('withdrawn while the record is being saved -> nothing kept, nothing shown', async () => {
    let agreed = true;
    deps.allowed = () => Promise.resolve(agreed);
    const { save } = deps;
    deps.save = async (r) => {
      agreed = false;
      await deps.forget(); // the clean-up is faster
      await save(r);
    };
    await report(1, [10, 20]);
    expect([shown, records]).toEqual([[], {}]);
  });

  it.each(['allowed', 'load', 'save', 'show'] as const)('withdrawn during %s and allowed again at once -> nothing kept or left on screen', async (step) => {
    const onScreen = new Set<string>();
    deps.show = (id) => Promise.resolve(void onScreen.add(id));
    deps.clear = (id) => Promise.resolve(void onScreen.delete(id));
    const original = deps[step] as (...args: unknown[]) => Promise<unknown>;
    let entered: () => void = () => undefined;
    let go: () => void = () => undefined;
    const [reached, waiting] = [new Promise<void>((r) => (entered = r)), new Promise<void>((r) => (go = r))];
    Object.assign(deps, { [step]: async (...args: unknown[]) => (entered(), await waiting, original(...args)) });
    const notifier = new Notifier(deps);
    const reported = report(1, [10, 20], A, 'claude.ai', notifier);
    await reached;
    const forgotten = notifier.forget(); // `allowed` stays true: consent and permission were given again
    go();
    await Promise.all([reported, forgotten]);
    expect([[...onScreen], records]).toEqual([[], {}]);
  });

  it('forget() waits for a report in progress', async () => {
    const notifier = new Notifier(deps);
    await Promise.all([report(1, [10, 20], A, 'claude.ai', notifier), notifier.forget()]);
    expect([shown, records]).toEqual([[], {}]);
    await report(1, [30, 40], A, 'claude.ai', notifier);
    expect(shown).toHaveLength(1); // later ones are announced
  });

  it('foreign or malformed messages are ignored', async () => {
    await report(1, [10, 20], A, 'example.com');
    const notifier = new Notifier(deps);
    for (const m of [null, 'completed', { type: 'completed' }, { type: 'completed', startedAt: 2, endedAt: 1 }, { type: 'completed', startedAt: 1, endedAt: 2, id: 'https://claude.ai/x' }, { type: 'other', startedAt: 1, endedAt: 2 }])
      await notifier.onMessage(m, { tabId: 1, host: 'claude.ai' });
    expect(shown).toEqual([]);
    expect([isCompleted({ type: 'completed', startedAt: 1, endedAt: 2, id: A }), isIsOpen({ type: 'is-open' }), isIsOpen({ type: 'is-open', id: 1 })]).toEqual([true, true, false]);
  });

  it('a click goes to the tab only if the conversation is still open there', async () => {
    await report(1, [10, 20]);
    await new Notifier(deps).onClick('tab-1');
    expect(focused).toEqual([1]);
    open = (_, id) => id === B; // moved on, or closed
    await new Notifier(deps).onClick('tab-1');
    await new Notifier(deps).onClick('tab-99');
    expect(focused).toEqual([1]);
  });
});
