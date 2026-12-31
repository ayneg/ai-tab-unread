/**
 * Tells the worker about completions this tab saw while it was not viewed.
 *
 * Only `eventSeq` counts: a restored red dot, a redraw or an unclear page never
 * raises it. The report waits a moment and is dropped if the red dot is gone by
 * then: the user has looked, here or in another tab of the conversation.
 */

import type { TabState } from '../core/state-machine.ts';
import type { Completed } from './messages.ts';

const DELAY_MS = 1000;
type Seen = Pick<TabState, 'conversationKey' | 'observed' | 'unread' | 'eventSeq' | 'runtime' | 'since'>;

const inRun = (runtime: Seen['runtime']): boolean => runtime === 'WORKING' || runtime === 'WAITING';

export class CompletionReporter {
  private last: Seen = { conversationKey: undefined, observed: false, unread: false, eventSeq: 0, runtime: 'UNKNOWN', since: 0 };
  private startedAt = 0;
  /** The same moment on a clock that nobody can set. It may stand still while the computer sleeps. */
  private started = 0;
  /** One per completion: the next run may start, or even end, before the last one is reported. */
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  /** Changes when the reports under way are void. */
  private epoch = 0;
  private stopped = false;

  constructor(
    private readonly idOf: (conversationKey: string) => Promise<string>,
    private readonly send: (message: Completed) => Promise<unknown>,
  ) {}

  /** Call with the state after every event. */
  update({ conversationKey, observed, unread, eventSeq, runtime, since }: Seen): void {
    if (this.stopped) return;
    const prev = this.last;
    this.last = { conversationKey, observed, unread, eventSeq, runtime, since };
    // The clock all tabs share, unlike `since`.
    // Going on after an answer is not a new run.
    if (inRun(runtime) && since !== prev.since && !(inRun(prev.runtime) && conversationKey === prev.conversationKey)) [this.startedAt, this.started] = [Date.now(), performance.now()];
    if (!unread) this.cancel(); // viewed, or another conversation
    else if (eventSeq > prev.eventSeq && !observed) {
      const endedAt = Date.now();
      // The clock may have been set back during the run.
      const times = { startedAt: Math.min(this.startedAt, endedAt - Math.round(performance.now() - this.started)), endedAt };
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        void this.report(times).catch(() => undefined);
      }, DELAY_MS);
      this.timers.add(timer);
    }
  }

  /** Id of the conversation open now; undefined for a new chat without one. */
  async currentId(): Promise<string | undefined> {
    const { conversationKey } = this.last;
    return conversationKey === undefined ? undefined : this.idOf(conversationKey);
  }

  /** For good: consent given again later is another reporter's, and nothing of this one may be sent then. */
  stop(): void {
    this.stopped = true;
    this.cancel();
  }

  private cancel(): void {
    this.epoch++;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  private async report(times: Pick<Completed, 'startedAt' | 'endedAt'>): Promise<void> {
    const { epoch } = this;
    const id = await this.currentId();
    if (epoch !== this.epoch) return;
    await this.send({ type: 'completed', ...times, ...(id === undefined ? {} : { id }) });
  }
}
