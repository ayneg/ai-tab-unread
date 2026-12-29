/**
 * Worker side: one notification per completion, and what a click on it does.
 *
 * The worker can be stopped at any time, so what it has to remember is kept in
 * `storage.session`: in memory only, gone when the browser closes.
 */

import { isCompleted, type IsOpen } from './messages.ts';

/** A second tab of the same conversation can report the same completion this much later (hidden tabs are slowed down). */
export const TWIN_MS = 90_000;
const MAX_RECORDS = 100;

/** Last completion that was reported, per conversation. */
interface LastReport {
  /** Document and `seq`: the same completion, sent twice, has the same value. */
  event: string;
  tabId: number;
  at: number;
  id?: string;
}
export type Records = Record<string, LastReport>;

export interface Sender {
  tabId: number;
  documentId: string;
  host: string;
}

export interface NotifierDeps {
  /** Consent and the optional permission, read at the time of the event. */
  allowed(): Promise<boolean>;
  load(): Promise<Records>;
  save(records: Records): Promise<void>;
  show(notificationId: string, service: string): Promise<void>;
  clear(notificationId: string): Promise<void>;
  /** False if the tab is gone, or not one of ours any more. */
  ask(tabId: number, question: IsOpen): Promise<boolean>;
  focus(tabId: number): Promise<void>;
  now(): number;
}

const SERVICES: Readonly<Record<string, string>> = { 'claude.ai': 'Claude', 'cursor.com': 'Cursor', 'www.cursor.com': 'Cursor', 'chatgpt.com': 'ChatGPT' };
const PREFIX = 'tab-';

export class Notifier {
  /** Reports are handled one after another, so that twins see each other's record. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly deps: NotifierDeps) {}

  onMessage(message: unknown, sender: Sender): Promise<void> {
    const service = SERVICES[sender.host];
    if (!service || !isCompleted(message)) return Promise.resolve();
    const { id, seq } = message;
    const result = this.queue.then(() => this.completed(id, `${sender.documentId}:${seq}`, sender.tabId, service));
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

  private async completed(id: string | undefined, event: string, tabId: number, service: string): Promise<void> {
    const { deps } = this;
    if (!(await deps.allowed())) return;
    const records = await deps.load();
    const key = id ?? `${PREFIX}${tabId}`;
    const last = records[key];
    const now = deps.now();
    if (last?.event === event) return; // sent twice
    if (last && last.tabId !== tabId && now - last.at < TWIN_MS) return; // same completion, seen by a second tab
    records[key] = { event, tabId, at: now, ...(id === undefined ? {} : { id }) };
    const newest = Object.entries(records).sort(([, a], [, b]) => b.at - a.at);
    await deps.save(Object.fromEntries(newest.slice(0, MAX_RECORDS)));
    const notificationId = `${PREFIX}${tabId}`;
    await deps.show(notificationId, service);
    if (!(await deps.allowed())) await deps.clear(notificationId); // withdrawn meanwhile
  }
}
