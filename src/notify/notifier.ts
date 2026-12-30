/**
 * Worker side: one notification per completion, and what a click on it does.
 *
 * The worker can be stopped at any time, so what it has to remember is kept in
 * `storage.session`: in memory only, gone when the browser closes.
 */

import { serviceOf, type Service } from '../sites/services.ts';
import { isCompleted, type Completed, type IsOpen } from './messages.ts';
import type { NotifySettings } from './settings.ts';

/** Another tab of the conversation can see the end of the same run this much later (hidden tabs are slowed down). */
export const TWIN_MS = 90_000;
const MAX_RECORDS = 100;

/** Last completion that was reported, per conversation. */
interface LastReport {
  tabId: number;
  /** When it was reported. */
  at: number;
  /** When the run ended, as seen by that tab. */
  endedAt: number;
  id?: string;
}
export type Records = Record<string, LastReport>;

export interface Sender {
  tabId: number;
  host: string;
}

export interface NotifierDeps {
  /** Consent and the optional permission, read at the time of the event. */
  allowed(): Promise<boolean>;
  settings(): Promise<NotifySettings>;
  load(): Promise<Records>;
  save(records: Records): Promise<void>;
  /** Deletes the records. */
  forget(): Promise<void>;
  show(notificationId: string, service: Service, name: string | undefined): Promise<void>;
  clear(notificationId: string): Promise<void>;
  /** False if the tab is gone, or not one of ours any more. */
  ask(tabId: number, question: IsOpen): Promise<boolean>;
  focus(tabId: number): Promise<void>;
  now(): number;
}

const PREFIX = 'tab-';

export class Notifier {
  /** Reports are handled one after another, so that twins see each other's record. */
  private queue: Promise<unknown> = Promise.resolve();
  /** Changes with `forget`: a report received before it is void, even if everything is allowed again by now. */
  private epoch = 0;

  constructor(private readonly deps: NotifierDeps) {}

  onMessage(message: unknown, sender: Sender): Promise<void> {
    const service = serviceOf(sender.host);
    if (!service || !isCompleted(message)) return Promise.resolve();
    const { epoch } = this;
    return this.run(() => this.completed(message, sender.tabId, service, async () => epoch === this.epoch && (await this.deps.allowed())));
  }

  /** After notifications were turned off or consent was withdrawn. Waits for a report in progress, which could save its record again. */
  forget(): Promise<void> {
    this.epoch++;
    return this.run(() => this.deps.forget());
  }

  private run(operation: () => Promise<void>): Promise<void> {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /** Goes to the tab if the conversation is still open there; otherwise does nothing. */
  async onClick(notificationId: string): Promise<void> {
    await this.deps.clear(notificationId);
    const tabId = Number(notificationId.slice(PREFIX.length));
    const latest = Object.values(await this.deps.load())
      .filter((r) => r.tabId === tabId)
      .sort((a, b) => b.at - a.at)[0];
    if (!latest || !(await this.deps.allowed())) return;
    if (await this.deps.ask(tabId, { type: 'is-open', ...(latest.id === undefined ? {} : { id: latest.id }) })) await this.deps.focus(tabId);
  }

  private async completed({ id, startedAt, endedAt, name }: Completed, tabId: number, service: Service, allowed: () => Promise<boolean>): Promise<void> {
    const { deps } = this;
    if (!(await allowed()) || (await deps.settings()).modes[service] !== 'extension') return;
    const records = await deps.load();
    const key = id ?? `${PREFIX}${tabId}`;
    const last = records[key];
    const now = deps.now();
    if (last?.endedAt === endedAt) return; // sent twice
    // Only the times of the runs count, not when the report arrives. (An end in the future: the clock was set back.)
    if (last && last.endedAt <= now) {
      if (endedAt <= last.endedAt) return; // an older run
      // A conversation has one run at a time, so one that started before the last had ended is the same, seen by a second tab.
      if (startedAt < last.endedAt && endedAt - last.endedAt < TWIN_MS) return;
    }
    records[key] = { tabId, at: now, endedAt, ...(id === undefined ? {} : { id }) };
    const newest = Object.entries(records).sort(([, a], [, b]) => b.at - a.at);
    await deps.save(Object.fromEntries(newest.slice(0, MAX_RECORDS)));
    // Turned off or withdrawn meanwhile: the records may have been deleted just before they were saved.
    if (!(await allowed())) return deps.forget();
    const { modes, names } = await deps.settings();
    if (modes[service] !== 'extension') return; // changed meanwhile
    const notificationId = `${PREFIX}${tabId}`;
    await deps.show(notificationId, service, names ? name : undefined);
    if (await allowed()) return;
    await deps.forget();
    await deps.clear(notificationId);
  }
}
