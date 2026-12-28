import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isCompleted, isIsOpen, type Completed } from '../src/notify/messages.ts';
import { Notifier, TWIN_MS, type NotifierDeps, type Records } from '../src/notify/notifier.ts';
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
  const see = (s: 'IDLE' | 'WORKING' | 'UNKNOWN', key: string | undefined = 'k'): void => {
    at += 5000;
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
    await wait();
    expect(sent).toEqual([{ type: 'completed', seq: 1, id: '#k' }]);
    run();
    await wait();
    see('IDLE'); // redraw
    await wait();
    expect(sent.map((m) => m.seq)).toEqual([1, 2]);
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
    expect(sent).toEqual([{ type: 'completed', seq: 1 }]);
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
      load: () => Promise.resolve(structuredClone(records)),
      save: (r) => Promise.resolve(void (records = r)),
      show: (id, service) => Promise.resolve(void shown.push(`${id} ${service}`)),
      clear: vi.fn(() => Promise.resolve()),
      ask: (tabId, { id }) => Promise.resolve(open(tabId, id)),
      focus: (tabId) => Promise.resolve(void focused.push(tabId)),
      now: () => now,
    };
  });
  /** A new Notifier each time: the worker may have been stopped in between. */
  const report = (tabId: number, seq: number, id: string | undefined = A, host = 'claude.ai', documentId = `doc${tabId}`): Promise<void> =>
    new Notifier(deps).onMessage({ type: 'completed', seq, ...(id ? { id } : {}) }, { tabId, documentId, host });

  it('two completions -> two notifications; a repeated report -> none', async () => {
    await report(1, 1);
    await report(1, 1);
    expect(shown).toEqual(['tab-1 Claude']);
    await report(1, 2);
    expect(shown).toHaveLength(2);
  });

  it('after a reload the count starts again: still a new completion', async () => {
    await report(1, 1);
    await report(1, 1, A, 'claude.ai', 'reloaded');
    expect(shown).toHaveLength(2);
  });

  it('two tabs of one conversation -> once per completion, whichever is first', async () => {
    const notifier = new Notifier(deps);
    const from = (tabId: number, seq: number): Promise<void> => notifier.onMessage({ type: 'completed', seq, id: A }, { tabId, documentId: `d${tabId}`, host: 'claude.ai' });
    await Promise.all([from(1, 1), from(2, 1)]);
    expect(shown).toHaveLength(1);
    now += TWIN_MS;
    await Promise.all([from(2, 2), from(1, 2)]);
    expect(shown).toHaveLength(2);
  });

  it('other conversations are independent; services by host', async () => {
    await report(1, 1, A);
    await report(2, 1, B, 'www.cursor.com');
    await report(3, 1, '');
    expect(shown).toEqual(['tab-1 Claude', 'tab-2 Cursor', 'tab-3 Claude']);
  });

  it('not allowed (consent or permission missing) -> nothing shown, nothing remembered', async () => {
    deps.allowed = () => Promise.resolve(false);
    await report(1, 1);
    expect([shown, records]).toEqual([[], {}]);
  });

  it('withdrawn while it is being shown -> removed again', async () => {
    vi.mocked(deps.allowed).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await report(1, 1);
    expect(deps.clear).toHaveBeenCalledWith('tab-1');
  });

  it('foreign or malformed messages are ignored', async () => {
    await report(1, 1, A, 'example.com');
    const notifier = new Notifier(deps);
    for (const m of [null, 'completed', { type: 'completed' }, { type: 'completed', seq: 1, id: 'https://claude.ai/x' }, { type: 'other', seq: 1 }])
      await notifier.onMessage(m, { tabId: 1, documentId: 'd', host: 'claude.ai' });
    expect(shown).toEqual([]);
    expect([isCompleted({ type: 'completed', seq: 1, id: A }), isIsOpen({ type: 'is-open' }), isIsOpen({ type: 'is-open', id: 1 })]).toEqual([true, true, false]);
  });

  it('a click goes to the tab only if the conversation is still open there', async () => {
    await report(1, 1);
    await new Notifier(deps).onClick('tab-1');
    expect(focused).toEqual([1]);
    open = (_, id) => id === B; // moved on, or closed
    await new Notifier(deps).onClick('tab-1');
    await new Notifier(deps).onClick('tab-99');
    expect(focused).toEqual([1]);
  });
});
