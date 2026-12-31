import { describe, expect, it } from 'vitest';
import { indicatorOf, initialState, reduce, type TabEvent, type TabState } from '../src/core/state-machine.ts';
import type { UiState } from '../src/core/types.ts';

let clock = 0;
/** Observations are 20 s apart unless `after` says otherwise. */
const obs = (state: UiState, key: string | null = 'c1', after = 20_000): TabEvent => ({
  type: 'observation',
  at: (clock += after),
  observation:
    key === null
      ? { state, confidence: state === 'UNKNOWN' ? 'unknown' : 'observed' }
      : { state, conversationKey: key, confidence: state === 'UNKNOWN' ? 'unknown' : 'observed' },
});
const vis = (observed: boolean): TabEvent => ({ type: 'visibility', observed });
const run = (events: TabEvent[], start: TabState = initialState(false)): TabState => events.reduce((s, e) => reduce(s, e), start);

describe('state machine – P0 unread', () => {
  it('marks unread when WORKING -> IDLE happens while not observed', () => {
    const s = run([vis(true), obs('IDLE'), obs('WORKING'), vis(false), obs('IDLE')]);
    expect(s.unread).toBe(true);
    expect(s.eventSeq).toBe(1);
  });

  it('does not mark unread when completion happens while observed', () => {
    const s = run([vis(true), obs('WORKING'), obs('IDLE')]);
    expect(s.unread).toBe(false);
    expect(s.eventSeq).toBe(1);
  });

  it('clears unread only when observed becomes true', () => {
    let s = run([obs('WORKING'), obs('IDLE')]);
    expect(s.unread).toBe(true);
    s = reduce(s, vis(false));
    expect(s.unread).toBe(true);
    s = reduce(s, vis(true));
    expect(s.unread).toBe(false);
  });

  it('never infers completion from IDLE without an observed WORKING (fresh load / reload / install)', () => {
    expect(run([obs('IDLE')]).unread).toBe(false);
    expect(run([obs('UNKNOWN'), obs('IDLE')]).unread).toBe(false);
  });

  it('UNKNOWN between WORKING and IDLE disarms (fail-safe: miss rather than invent)', () => {
    const s = run([obs('WORKING'), obs('UNKNOWN'), obs('IDLE')]);
    expect(s.unread).toBe(false);
    expect(s.eventSeq).toBe(0);
  });

  it('WORKING -> UNKNOWN -> WORKING -> IDLE re-arms and counts once', () => {
    const s = run([obs('WORKING'), obs('UNKNOWN'), obs('WORKING'), obs('IDLE')]);
    expect(s.unread).toBe(true);
    expect(s.eventSeq).toBe(1);
  });

  it('repeated IDLE re-renders do not create duplicate events', () => {
    const s = run([obs('WORKING'), obs('IDLE'), obs('IDLE'), obs('IDLE')]);
    expect(s.eventSeq).toBe(1);
  });

  it('two runs count twice; unread persists until viewed', () => {
    const s = run([obs('WORKING'), obs('IDLE'), obs('WORKING'), obs('IDLE')]);
    expect(s.eventSeq).toBe(2);
    expect(s.unread).toBe(true);
  });

  it('low-confidence observations are treated as UNKNOWN', () => {
    const s = run([
      obs('WORKING'),
      { type: 'observation', at: (clock += 20_000), observation: { state: 'IDLE', conversationKey: 'c1', confidence: 'unknown' } },
    ]);
    expect(s.runtime).toBe('UNKNOWN');
    expect(s.unread).toBe(false);
  });

  it('conversation switch discards the old run and old unread mark', () => {
    expect(run([obs('WORKING', 'c1'), obs('IDLE', 'c2')]).unread).toBe(false);
    const s = run([obs('WORKING', 'c1'), obs('IDLE', 'c1'), obs('IDLE', 'c2')]);
    expect(s.unread).toBe(false);
    expect(s.conversationKey).toBe('c2');
  });

  it('new chat adopts its id mid-run (/new -> /chat/<id>) without losing the run', () => {
    const s = run([obs('WORKING', null), obs('WORKING', 'c9'), obs('IDLE', 'c9')]);
    expect(s.unread).toBe(true);
  });

  it('navigating from a conversation to "new" (no key) discards the run', () => {
    expect(run([obs('WORKING', 'c1'), obs('IDLE', null)]).unread).toBe(false);
  });

  it('becoming observed during WORKING then leaving before finish still marks', () => {
    const s = run([vis(false), obs('WORKING'), vis(true), vis(false), obs('IDLE')]);
    expect(s.unread).toBe(true);
  });
});

describe('state machine – loading vs real runs', () => {
  it('a short busy phase while the page loads is not a run (reload, background tab)', () => {
    const s = run([vis(false), obs('UNKNOWN'), obs('WORKING', 'c1', 100), obs('IDLE', 'c1', 3000)]);
    expect(s.unread).toBe(false);
    expect(s.eventSeq).toBe(0);
  });
  it('composer first, then busy loading, is not a run either', () => {
    const s = run([obs('IDLE'), obs('WORKING', 'c1', 500), obs('IDLE', 'c1', 1500)]);
    expect(s.eventSeq).toBe(0);
  });
  it('switching conversation needs trust again', () => {
    const s = run([obs('IDLE', 'c1'), obs('WORKING', 'c1'), obs('IDLE', 'c1'), obs('WORKING', 'c2'), obs('IDLE', 'c2', 800)]);
    expect(s.eventSeq).toBe(1);
    expect(s.unread).toBe(false);
  });
  it('a run already in progress when the page opened counts once it has lasted', () => {
    expect(run([obs('WORKING'), obs('IDLE', 'c1', 10_000)]).unread).toBe(true);
  });
  it('short runs count in a settled conversation, also right after each other', () => {
    const s = run([
      obs('IDLE'),
      obs('WORKING', 'c1', 5000),
      obs('IDLE', 'c1', 400),
      obs('WORKING', 'c1', 100),
      obs('IDLE', 'c1', 400),
    ]);
    expect(s.eventSeq).toBe(2);
  });
});

describe('indicator precedence: (waiting >) unread > working > none', () => {
  const settled = [vis(false), obs('IDLE'), obs('WORKING')];
  it('working while a trusted run is in progress, viewed or not', () => {
    expect(indicatorOf(run(settled))).toBe('working');
    expect(indicatorOf(run([...settled, vis(true)]))).toBe('working');
  });
  it('watched completion goes back to none', () => {
    expect(indicatorOf(run([...settled, vis(true), obs('IDLE')]))).toBe('none');
  });
  it('unread stays through a follow-up run; after viewing, that run shows as working', () => {
    const s = run([...settled, obs('IDLE'), obs('WORKING')]);
    expect(indicatorOf(s)).toBe('unread');
    expect(indicatorOf(reduce(s, vis(true)))).toBe('working');
  });
  it('UNKNOWN shows nothing, but does not clear unread', () => {
    expect(indicatorOf(run([...settled, obs('UNKNOWN')]))).toBe('none');
    expect(indicatorOf(run([...settled, obs('IDLE'), obs('UNKNOWN')]))).toBe('unread');
  });
  it('an untrusted WORKING (page loading) shows nothing', () => {
    expect(indicatorOf(run([obs('UNKNOWN'), obs('WORKING')]))).toBe('none');
  });
});

describe('waiting for the user', () => {
  const waiting = [vis(false), obs('IDLE'), obs('WORKING'), obs('WAITING')];
  it('yellow, no completion; going on -> green; the end counts once', () => {
    let s = run(waiting);
    expect([indicatorOf(s), s.eventSeq, s.unread]).toEqual(['waiting', 0, false]);
    s = reduce(s, obs('WORKING', 'c1', 500));
    expect([indicatorOf(s), s.eventSeq]).toEqual(['working', 0]);
    s = reduce(s, obs('IDLE'));
    expect([indicatorOf(s), s.eventSeq]).toEqual(['unread', 1]);
  });
  it('viewing the tab, and leaving it, changes nothing', () => {
    const s = run([...waiting, vis(true)]);
    expect(indicatorOf(s)).toBe('waiting');
    expect(indicatorOf(reduce(s, vis(false)))).toBe('waiting');
  });
  it('wins over red, which comes back unless the tab was viewed meanwhile', () => {
    const s = run([vis(false), obs('IDLE'), obs('WORKING'), obs('IDLE'), obs('WORKING'), obs('WAITING')]);
    expect([indicatorOf(s), s.unread]).toEqual(['waiting', true]);
    expect(indicatorOf(reduce(s, obs('WORKING')))).toBe('unread');
    expect(indicatorOf(run([vis(true), vis(false), obs('WORKING')], s))).toBe('working');
  });
  it('a run that ends without going on is an end: red only if not viewed', () => {
    expect(indicatorOf(run([...waiting, obs('IDLE')]))).toBe('unread');
    expect(indicatorOf(run([...waiting, vis(true), obs('IDLE')]))).toBe('none');
  });
  it('already waiting when the page opens -> yellow at once, green right after the answer', () => {
    const s = run([obs('UNKNOWN'), obs('WAITING', 'c1', 100)]);
    expect(indicatorOf(s)).toBe('waiting');
    expect(indicatorOf(reduce(s, obs('WORKING', 'c1', 3000)))).toBe('working');
  });
  it("the last conversation's prompt, still there right after a switch, is no run of the new one", () => {
    const s = run([...waiting, obs('WAITING', 'c2', 300), obs('IDLE', 'c2', 500)]);
    expect([indicatorOf(s), s.eventSeq]).toEqual(['none', 0]);
  });
  it('unclear page -> no yellow, and no completion after it', () => {
    const s = run([...waiting, obs('UNKNOWN')]);
    expect(indicatorOf(s)).toBe('none');
    expect(reduce(s, obs('IDLE')).eventSeq).toBe(0);
  });
});
