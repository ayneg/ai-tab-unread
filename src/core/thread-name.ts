/**
 * The name of the open conversation, from the page's title or, where that does
 * not name it, from what the adapter found (SiteAdapter.label). For showing only:
 * it is never stored or sent. No name is better than a wrong one.
 */

import type { Label } from './types.ts';

export const MAX_NAME = 80;
const SITE = /(?:claude(?: code)?|cursor(?: (?:web )?agents?| projects?)?|chatgpt)/.source;
const SUFFIX = new RegExp(`(?:^|\\s+)[|\\-–—·]\\s+${SITE}$`, 'i');
const PREFIX = new RegExp(`^${SITE}\\s+[|\\-–—·](?:\\s+|$)`, 'i');
const GENERIC = new RegExp(`^(?:${SITE}|agents?|projects?|home|untitled|new (?:chat|session|agent|project|conversation)|新しい(?:チャット|セッション|エージェント|プロジェクト|会話))$`, 'i');

/** Undefined if the title names no conversation. */
export const nameFrom = (title: string): string | undefined => nameOf(clean(title).replace(/^\(\d+\+?\)\s+/, '').replace(SUFFIX, '').replace(PREFIX, ''));

/** Without control characters, and those that change the direction of the text around them. */
const clean = (text: string): string => text.replace(/[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\s]+/gu, ' ').trim();

/** For a text that holds nothing but the name. */
export function nameOf(text: string): string | undefined {
  const name = clean(text);
  if (name === '' || GENERIC.test(name)) return undefined;
  const characters = Array.from(name);
  return characters.length > MAX_NAME ? `${characters.slice(0, MAX_NAME - 1).join('').trimEnd()}…` : name;
}

/** The page's title, or a `label` from the adapter. Neither: the page shows no name now. */
export type NameSource = { title: string } | { label: Label | undefined };
const textOf = (source: NameSource): string | undefined => ('title' in source ? source.title : source.label?.text);

/** Notices a text that still belongs to the conversation that was open before. */
export class ThreadName {
  private key: string | undefined;
  /** The conversation that was open last, with its text. A page without one in between does not count. */
  private last: { key: string; text: string | undefined } | undefined;
  private stale: string | undefined;

  /** Call with the conversation and the source after every event. */
  update(key: string | undefined, source: NameSource): void {
    this.key = key;
    if (key === undefined) return;
    if (this.last && key !== this.last.key) this.stale = this.last.text;
    const text = textOf(source);
    // Nothing shown, e.g. between two conversations: the old text may still come back.
    if (text !== undefined && text !== this.stale) this.stale = undefined;
    this.last = { key, text: text ?? this.last?.text };
  }

  /** `key`: the conversation at the address the page has now. */
  get(key: string | undefined, source: NameSource): string | undefined {
    const text = textOf(source);
    if (key === undefined || key !== this.key || text === undefined) return undefined;
    if ('title' in source) return text === this.stale ? undefined : nameFrom(text);
    return text === this.stale && !source.label?.confirmed ? undefined : nameOf(text);
  }
}
