/**
 * The name of the open conversation, from the page's title. For showing only:
 * it is never stored or sent. No name is better than a wrong one.
 */

export const MAX_NAME = 80;
const SITE = /(?:claude(?: code)?|cursor(?: (?:web )?agents?| projects?)?|chatgpt)/.source;
const SUFFIX = new RegExp(`(?:^|\\s+)[|\\-–—·]\\s+${SITE}$`, 'i');
const PREFIX = new RegExp(`^${SITE}\\s+[|\\-–—·](?:\\s+|$)`, 'i');
const GENERIC = new RegExp(`^(?:${SITE}|agents?|projects?|home|untitled|new (?:chat|session|agent|project|conversation)|新しい(?:チャット|セッション|エージェント|プロジェクト|会話))$`, 'i');

/** Undefined if the title names no conversation. */
export function nameFrom(title: string): string | undefined {
  // Control characters, and those that change the direction of the text around them.
  let name = title.replace(/[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\s]+/gu, ' ').trim();
  name = name.replace(/^\(\d+\+?\)\s+/, '').replace(SUFFIX, '').replace(PREFIX, '').trim();
  if (name === '' || GENERIC.test(name)) return undefined;
  const characters = Array.from(name);
  return characters.length > MAX_NAME ? `${characters.slice(0, MAX_NAME - 1).join('').trimEnd()}…` : name;
}

/** Notices a title that still belongs to the conversation that was open before. */
export class ThreadName {
  private key: string | undefined;
  /** The conversation that was open last, with its title. A page without one in between does not count. */
  private last: { key: string; title: string } | undefined;
  private stale: string | undefined;

  /** Call with the conversation and the title after every event. */
  update(key: string | undefined, title: string): void {
    this.key = key;
    if (key === undefined) return;
    if (this.last && key !== this.last.key) this.stale = this.last.title;
    if (title !== this.stale) this.stale = undefined;
    this.last = { key, title };
  }

  /** `key`: the conversation at the address the page has now. */
  get(key: string | undefined, title: string): string | undefined {
    return key === undefined || key !== this.key || title === this.stale ? undefined : nameFrom(title);
  }
}
