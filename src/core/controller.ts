/**
 * Wires one tab together: adapter reads -> state machine -> favicon.
 *
 * DOM observation is bounded: one MutationObserver on <body> restricted to
 * childList + a short attribute filter, with trailing-edge debounce capped by a
 * maximum wait (streaming mutates the DOM continuously, which would otherwise
 * postpone the read until the run is over and hide WORKING). We never
 * re-scan on a timer. SPA navigations are picked up because they mutate the
 * DOM; we also re-read on popstate, and once to confirm a run that was already
 * in progress when the page opened, and once when an end has to last (holdMs).
 *
 * Note on background throttling: the debounce uses setTimeout, which Chrome
 * may delay in hidden tabs (≈1 s, or up to 1 min under intensive throttling).
 * That delays the mark; it does not lose it. Verified behaviour is pending E2E.
 */

import { DEFAULT_TIMING, indicatorOf, initialState, reduce, type TabEvent, type TabState, type Timing } from './state-machine.ts';
import { watchVisibility } from './visibility.ts';
import type { FaviconController } from './favicon.ts';
import type { Observation, SiteAdapter } from './types.ts';

export interface ControllerOptions {
  win: Window;
  adapter: SiteAdapter;
  favicon: Pick<FaviconController, 'setIndicator' | 'dispose'>;
  debounceMs?: number;
  /** Upper bound on how long continuous mutations may postpone a read. */
  maxWaitMs?: number;
  timing?: Timing;
  onState?: (state: TabState, event: TabEvent) => void;
}

const ATTRIBUTE_FILTER = ['aria-label', 'aria-busy', 'data-is-streaming', 'data-talvt-turn-state', 'data-open-decision', 'disabled', 'contenteditable'];

export class TabController {
  private state: TabState;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private confirmTimer: ReturnType<typeof setTimeout> | undefined;
  /** An end of the run that has been seen but has not lasted long enough yet. */
  private held: { observation: Observation; since: number } | undefined;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  /** When the first mutation of the pending batch was seen. */
  private pendingSince = 0;
  private readonly cleanups: (() => void)[] = [];

  constructor(private readonly opts: ControllerOptions) {
    this.state = initialState(false);
  }

  get snapshot(): TabState {
    return this.state;
  }

  start(): void {
    const { win } = this.opts;
    this.cleanups.push(watchVisibility(win, (observed) => this.onVisibility(observed)));

    const mo = new MutationObserver(() => this.schedule());
    mo.observe(win.document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ATTRIBUTE_FILTER,
    });
    this.cleanups.push(() => mo.disconnect());

    const onPop = (): void => this.schedule();
    win.addEventListener('popstate', onPop);
    this.cleanups.push(() => win.removeEventListener('popstate', onPop));

    this.readNow();
  }

  stop(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    if (this.confirmTimer !== undefined) clearTimeout(this.confirmTimer);
    if (this.holdTimer !== undefined) clearTimeout(this.holdTimer);
    for (const c of this.cleanups.splice(0)) c();
    this.opts.favicon.dispose();
  }

  /** Apply a mark stored for this conversation, or cleared in another tab. */
  mark(unread: boolean): void {
    this.dispatch({ type: 'mark', unread });
  }

  /** Read the adapter immediately (also used by tests). */
  readNow(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    const url = new URL(this.opts.win.location.href);
    if (!this.opts.adapter.matches(url)) {
      this.observe({ state: 'UNKNOWN', confidence: 'unknown' });
      return;
    }
    this.observe(this.opts.adapter.read(this.opts.win.document, url));
  }

  private observe(observation: Observation): void {
    if (this.hold(observation)) return;
    this.dispatch({ type: 'observation', observation, at: performance.now() });
    // A run already in progress when the page opened is trusted only after
    // `confirmMs`; look again then, as a quiet run may not mutate the DOM.
    const { runtime, trusted, since } = this.state;
    if (this.confirmTimer !== undefined) clearTimeout(this.confirmTimer);
    this.confirmTimer = undefined;
    if (runtime === 'WORKING' && !trusted) {
      const due = since + (this.opts.timing ?? DEFAULT_TIMING).confirmMs - performance.now();
      this.confirmTimer = setTimeout(() => this.readNow(), Math.max(due, 0) + 1);
    }
  }

  /** True while the end of a run is still waiting for its `holdMs`. */
  private hold(observation: Observation): boolean {
    if (this.holdTimer !== undefined) clearTimeout(this.holdTimer);
    this.holdTimer = undefined;
    const ends =
      observation.holdMs !== undefined &&
      observation.state === 'IDLE' &&
      this.state.runtime === 'WORKING' &&
      this.state.trusted && // waiting must not turn a page that was loading into a run
      observation.conversationKey === this.state.conversationKey;
    if (!ends) {
      this.held = undefined;
      return false;
    }
    const now = performance.now();
    this.held = { observation, since: this.held?.since ?? now };
    const left = this.held.since + (observation.holdMs ?? 0) - now;
    if (left <= 0) {
      this.held = undefined;
      return false;
    }
    this.holdTimer = setTimeout(() => this.readNow(), left + 1);
    return true;
  }

  private onVisibility(observed: boolean): void {
    // The user is leaving: what is on screen now was seen, so read it before
    // recording the departure. Otherwise a completion still waiting for its
    // debounced read would be marked although the user watched it finish.
    if (!observed && this.timer !== undefined) this.readNow();
    // The same goes for an end that is still being held.
    if (!observed && this.held && this.state.observed) {
      const { observation } = this.held;
      this.held = undefined;
      clearTimeout(this.holdTimer);
      this.holdTimer = undefined;
      this.dispatch({ type: 'observation', observation, at: performance.now() });
    }
    this.dispatch({ type: 'visibility', observed });
  }

  private schedule(): void {
    const { debounceMs = 300, maxWaitMs = 1000 } = this.opts;
    const now = performance.now();
    if (this.timer === undefined) {
      this.pendingSince = now;
    } else {
      // Past the cap, keep the timer that is already due instead of resetting it.
      if (now + debounceMs > this.pendingSince + maxWaitMs) return;
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => this.readNow(), debounceMs);
  }

  private dispatch(event: TabEvent): void {
    const prev = this.state;
    this.state = reduce(prev, event, this.opts.timing);
    const indicator = indicatorOf(this.state);
    if (indicatorOf(prev) !== indicator) void this.opts.favicon.setIndicator(indicator);
    this.opts.onState?.(this.state, event);
  }
}
