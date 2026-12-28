/** Messages inside the extension. `id` is the code of the conversation (src/unread/store.ts), if it has one yet. */

/** Content script -> worker: this tab saw a run end while nobody was looking. */
export interface Completed {
  type: 'completed';
  /** `eventSeq` of the tab's state machine: tells a repeated report from a new completion. */
  seq: number;
  id?: string;
}

/** Worker -> content script: is this conversation still open here? Answer: boolean. */
export interface IsOpen {
  type: 'is-open';
  id?: string;
}

const isId = (value: unknown): boolean => value === undefined || (typeof value === 'string' && /^[0-9a-f]{32}$/.test(value));
const fields = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? { ...value } : {});

export function isCompleted(value: unknown): value is Completed {
  const { type, seq, id } = fields(value);
  return type === 'completed' && Number.isInteger(seq) && isId(id);
}

export function isIsOpen(value: unknown): value is IsOpen {
  const { type, id } = fields(value);
  return type === 'is-open' && isId(id);
}
