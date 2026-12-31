/**
 * Pure per-tab state machine.
 *
 * Definition of "unread" (PRD §3): a WORKING -> IDLE transition that this
 * extension *itself observed* in this tab, for the same conversation, while
 * the tab was not being viewed, and that has not been viewed since.
 *
 * Conservative rules:
 *  - IDLE without a preceding observed WORKING (same conversation) is never a
 *    completion. This covers fresh installs, page loads and reloads. (A mark
 *    stored before a reload is put back by src/unread.)
 *  - A page that is still loading can look busy for a moment. A WORKING phase
 *    is therefore trusted only if the conversation had been IDLE for
 *    `settleMs` before it, or once it has lasted `confirmMs`.
 *  - UNKNOWN (or low-confidence observations) drops the pending run, so a
 *    later IDLE is not treated as a completion. We prefer a missed mark over
 *    an invented one.
 *  - A conversation-key change discards the old run and any old unread mark,
 *    except the first assignment of a key to a new chat (undefined -> id).
 *  - Unread is cleared only by an explicit `observed: true` visibility event
 *    (tab visible AND its window focused), here or in another tab of the same
 *    conversation (`mark`).
 *  - WAITING (for the user's answer) is part of the run: neither its start nor a
 *    return to WORKING is a completion. Viewing the tab does not end it.
 *  - `eventSeq` counts completions seen here. Restoring a stored mark is none.
 */

import type { Observation, UiState } from './types.ts';

/** What the favicon shows. */
export type Indicator = 'none' | 'working' | 'waiting' | 'unread';

export interface TabState {
  runtime: UiState;
  /** When `runtime` last changed (same clock as `TabEvent.at`). */
  since: number;
  /** True once WORKING or WAITING in this conversation is trusted to be a real run. */
  trusted: boolean;
  unread: boolean;
  conversationKey: string | undefined;
  /** Whether the tab is currently viewed (visible + window focused). */
  observed: boolean;
  /** Monotonic count of completion events detected in this tab. */
  eventSeq: number;
}

export type TabEvent =
  | { type: 'observation'; observation: Observation; at: number }
  | { type: 'visibility'; observed: boolean }
  /** The stored mark of this conversation was found (true) or cleared elsewhere (false). */
  | { type: 'mark'; unread: boolean };

export interface Timing {
  /** IDLE for this long means the page has finished loading; WAITING, that the prompt belongs to a run here. */
  settleMs: number;
  /** WORKING for this long is a run even if the page never looked settled. */
  confirmMs: number;
}

export const DEFAULT_TIMING: Timing = { settleMs: 2000, confirmMs: 10_000 };

export const initialState = (observed: boolean): TabState => ({
  runtime: 'UNKNOWN',
  since: 0,
  trusted: false,
  unread: false,
  conversationKey: undefined,
  observed,
  eventSeq: 0,
});

/**
 * Precedence: waiting > unread > working > none. A result the user has not seen
 * stays visible even if a follow-up run starts, except while that run waits for
 * the user: `unread` is kept meanwhile. UNKNOWN never shows either dot.
 */
export function indicatorOf(state: TabState): Indicator {
  if (state.runtime === 'WAITING') return 'waiting';
  if (state.unread) return 'unread';
  return state.runtime === 'WORKING' && state.trusted ? 'working' : 'none';
}

export function reduce(state: TabState, event: TabEvent, timing: Timing = DEFAULT_TIMING): TabState {
  switch (event.type) {
    case 'visibility':
      return {
        ...state,
        observed: event.observed,
        // Viewing the tab acknowledges any pending completion.
        unread: event.observed ? false : state.unread,
      };
    case 'mark':
      return { ...state, unread: event.unread && !state.observed };
    case 'observation':
      return reduceObservation(state, event.observation, event.at, timing);
  }
}

function reduceObservation(prev: TabState, obs: Observation, at: number, timing: Timing): TabState {
  let state = prev;

  // A new chat gets its id only after the first message is sent
  // (e.g. /new -> /chat/<id>). Adopt that id without dropping the run.
  if (state.conversationKey === undefined && obs.conversationKey !== undefined) {
    state = { ...state, conversationKey: obs.conversationKey };
  } else if (obs.conversationKey !== state.conversationKey) {
    // Conversation switch / SPA navigation: isolate the old conversation.
    state = {
      ...state,
      conversationKey: obs.conversationKey,
      trusted: false,
      unread: false,
      runtime: 'UNKNOWN',
      since: at,
    };
  }

  const next: UiState = obs.confidence === 'observed' ? obs.state : 'UNKNOWN';
  const elapsed = at - state.since;
  const trusted =
    state.trusted ||
    // Not at once: right after a switch the last conversation's prompt may still be there.
    (state.runtime === 'WAITING' && elapsed >= timing.settleMs) ||
    (state.runtime === 'WORKING' && elapsed >= timing.confirmMs) ||
    (state.runtime === 'IDLE' && next === 'WORKING' && elapsed >= timing.settleMs);
  const completed = (state.runtime === 'WORKING' || state.runtime === 'WAITING') && next === 'IDLE' && trusted;

  return {
    ...state,
    runtime: next,
    since: next === state.runtime ? state.since : at,
    trusted,
    eventSeq: state.eventSeq + (completed ? 1 : 0),
    // Finished while being watched => nothing to mark.
    unread: state.unread || (completed && !state.observed),
  };
}
