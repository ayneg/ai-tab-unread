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
type Seen = Pick<TabState, 'conversationKey' | 'observed' | 'unread' | 'eventSeq'>;

export class CompletionReporter {
  private last: Seen = { conversationKey: undefined, observed: false, unread: false, eventSeq: 0 };
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly idOf: (conversationKey: string) => Promise<string>,
    private readonly send: (message: Completed) => Promise<unknown>,
  ) {}

  /** Call with the state after every event. */
  update({ conversationKey, observed, unread, eventSeq }: Seen): void {
    const prev = this.last;
    this.last = { conversationKey, observed, unread, eventSeq };
    if (!unread) this.stop(); // viewed, or another conversation
    else if (eventSeq > prev.eventSeq && !observed) {
      this.stop();
      this.timer = setTimeout(() => void this.report().catch(() => undefined), DELAY_MS);
    }
  }

  /** Id of the conversation open now; undefined for a new chat without one. */
  async currentId(): Promise<string | undefined> {
    const { conversationKey } = this.last;
    return conversationKey === undefined ? undefined : this.idOf(conversationKey);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private async report(): Promise<void> {
    const { eventSeq } = this.last;
    const id = await this.currentId();
    if (!this.last.unread) return;
    await this.send({ type: 'completed', seq: eventSeq, ...(id === undefined ? {} : { id }) });
  }
}
