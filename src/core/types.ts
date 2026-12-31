/**
 * Shared contracts between site adapters and the core.
 *
 * Adapters only ever emit UI *state metadata*. They never pass conversation
 * text, titles, cookies, tokens or any other page content into the core.
 */

/** WAITING: the run has stopped until the user answers (a permission, a question, a plan). */
export type UiState = 'UNKNOWN' | 'IDLE' | 'WORKING' | 'WAITING';

export interface Observation {
  /** What the adapter can see in the UI right now. */
  state: UiState;
  /**
   * Opaque per-conversation key derived from the URL path (e.g. a chat id).
   * Kept in memory; stored only as a hash (src/unread), never transmitted.
   */
  conversationKey?: string;
  /**
   * 'observed' = the adapter found positive UI evidence for `state`.
   * 'unknown'  = the adapter could not establish the state (selectors missing,
   *              page still loading, ...). The core treats this as UNKNOWN.
   */
  confidence: 'observed' | 'unknown';
  /**
   * With IDLE: the run counts as ended only if IDLE lasts this long. For pages
   * where one agent can stop shortly before another takes over.
   */
  holdMs?: number;
}

export interface SiteAdapter {
  /** Stable id for logs/tests, e.g. 'claude-chat'. */
  readonly id: string;
  matches(url: URL): boolean;
  /**
   * Read the current UI state from the document. Must be cheap and bounded:
   * a handful of querySelector calls, no full-text scans.
   */
  read(doc: Document, url: URL): Observation;
}
