/** Messages inside the extension. `id` is the code of the conversation (src/unread/store.ts), if it has one yet. */

import { MAX_NAME } from '../core/thread-name.ts';
import { SERVICES, type Service } from '../sites/services.ts';

/** Content script -> worker: this tab saw a run end while nobody was looking. */
export interface Completed {
  type: 'completed';
  /** When this tab saw the run start and end, in ms: tells one run seen by two tabs from two runs. */
  startedAt: number;
  endedAt: number;
  id?: string;
  /** The conversation's name, for the notification only. */
  name?: string;
}

/** Worker -> content script: is this conversation still open here? Answer: boolean. */
export interface IsOpen {
  type: 'is-open';
  id?: string;
}

/** Extension's page -> content script: which conversation is open here? Answer: Described. */
export interface Describe {
  type: 'describe';
}
export interface Described {
  id: string;
  service: Service;
  name?: string;
}

const isName = (value: unknown): boolean => value === undefined || (typeof value === 'string' && value !== '' && Array.from(value).length <= MAX_NAME);
const isId = (value: unknown): boolean => value === undefined || (typeof value === 'string' && /^[0-9a-f]{32}$/.test(value));
const fields = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? { ...value } : {});

export function isCompleted(value: unknown): value is Completed {
  const { type, startedAt, endedAt, id, name } = fields(value);
  return type === 'completed' && Number.isInteger(startedAt) && Number.isInteger(endedAt) && Number(startedAt) <= Number(endedAt) && isId(id) && isName(name);
}

export function isIsOpen(value: unknown): value is IsOpen {
  const { type, id } = fields(value);
  return type === 'is-open' && isId(id);
}

export const isDescribe = (value: unknown): value is Describe => fields(value).type === 'describe';

export function isDescribed(value: unknown): value is Described {
  const { id, service, name } = fields(value);
  return SERVICES.some((s) => s === service) && id !== undefined && isId(id) && isName(name);
}
