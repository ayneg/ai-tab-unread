/**
 * Keeps one tab's red dot and the stored entry of its conversation in step.
 *
 *  - completion while not viewed -> entry added (also once a new chat gets its id)
 *  - conversation opened while not viewed -> red again if there is an entry
 *  - conversation viewed -> entry removed, which clears its other tabs too
 *
 * Restoring is not a completion: it never changes `eventSeq`, the only signal
 * of a finished run. If storage fails, the dot works as before, in this tab.
 */

import type { TabState } from '../core/state-machine.ts';
import type { UnreadStore } from './store.ts';

type Seen = Pick<TabState, 'conversationKey' | 'observed' | 'unread'>;

export class UnreadSync {
  private last: Seen = { conversationKey: undefined, observed: false, unread: false };
  /** Entry id of the current conversation, once computed. */
  private id: string | undefined;
  /** Changes when the conversation does, is viewed or loses its entry: an older lookup is void. */
  private epoch = 0;
  private stopped = false;
  /** Operations of this tab run one after another. */
  private queue: Promise<void> = Promise.resolve();
  private readonly unsubscribe: () => void;

  constructor(
    private readonly store: UnreadStore,
    private readonly mark: (unread: boolean) => void,
  ) {
    this.unsubscribe = store.onChange((id, unread) => this.onStored(id, unread));
  }

  /** Call with the state after every event. */
  update({ conversationKey, observed, unread }: Seen): void {
    const prev = this.last;
    this.last = { conversationKey, observed, unread };
    const opened = conversationKey !== prev.conversationKey;
    if (opened) this.id = undefined;
    if (opened || (observed && !prev.observed)) this.epoch++;
    if (conversationKey === undefined) return;

    if (observed) {
      if (opened || !prev.observed) this.run(conversationKey, (id) => this.store.remove(id));
    } else if (unread) {
      if (opened || !prev.unread) this.run(conversationKey, (id) => this.add(id));
    } else if (opened) {
      const epoch = this.epoch;
      this.run(conversationKey, async (id) => {
        if ((await this.store.has(id)) && epoch === this.epoch) this.apply(true);
      });
    }
  }

  /** Leaves existing entries alone: a tab that stops has not been viewed. */
  stop(): void {
    this.stopped = true;
    try {
      this.unsubscribe();
    } catch {
      // The extension was updated or removed; its listeners are gone already.
    }
  }

  private onStored(id: string, unread: boolean): void {
    if (this.stopped || id !== this.id) return;
    // Another tab of the conversation the user is looking at reported its end.
    if (unread && this.last.observed) void this.store.remove(id).catch(() => undefined);
    if (!unread) {
      this.epoch++; // a lookup may have read the entry just before it went
      this.apply(false); // viewed in another tab
    }
  }

  private apply(unread: boolean): void {
    if (this.stopped || this.last.unread === unread) return;
    this.last = { ...this.last, unread }; // already stored, so nothing to write
    this.mark(unread);
  }

  private async add(id: string): Promise<void> {
    await this.store.add(id);
    // Consent was withdrawn while it was being written, and may have been given again since.
    if (this.stopped) await this.store.remove(id);
  }

  private run(conversationKey: string, operation: (id: string) => Promise<void>): void {
    this.queue = this.queue
      .then(async () => {
        if (this.stopped) return;
        const id = await this.store.idOf(conversationKey);
        if (this.stopped) return; // also if consent has been given again since: that is another UnreadSync
        if (conversationKey === this.last.conversationKey) this.id = id;
        await operation(id);
      })
      .catch(() => undefined);
  }
}
