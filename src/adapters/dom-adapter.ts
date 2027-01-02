/**
 * Generic selector-driven adapter. Each supported site provides a config;
 * all site-specific DOM knowledge lives in ./sites.ts so it can be updated
 * after live verification without touching the core.
 *
 * Reads are bounded: a fixed number of querySelector(All) calls over
 * attribute selectors. No text content is read, except by a site's `label`.
 */

import type { Label, Observation, SiteAdapter } from '../core/types.ts';

export interface SiteConfig {
  id: string;
  matches(url: URL): boolean;
  /** Return a stable key for the conversation, or undefined for "new/none". */
  conversationKey(url: URL): string | undefined;
  /** Any match => WAITING, whatever else is there: a page may stay busy while it waits for the user. */
  waitingSelectors?: readonly string[];
  /** Any match => WORKING (positive evidence a response/run is in progress). */
  workingSelectors: readonly string[];
  /**
   * Labeled buttons whose aria-label matches this pattern also count as
   * WORKING evidence (e.g. "Stop response", "Interrupt").
   */
  workingButtonLabel?: RegExp;
  /** Any match (with no WAITING or WORKING evidence) => IDLE. None => UNKNOWN. */
  idleSelectors: readonly string[] | ((url: URL) => readonly string[]);
  /** See Observation.holdMs. */
  idleHoldMs?: number;
  /** See SiteAdapter.label. */
  label?(doc: Document, url: URL): Label | undefined;
}

export function createDomAdapter(config: SiteConfig): SiteAdapter {
  return {
    id: config.id,
    matches: config.matches,
    ...(config.label ? { label: config.label } : {}),
    read(doc: Document, url: URL): Observation {
      const conversationKey = config.conversationKey(url);
      const base = conversationKey === undefined ? {} : { conversationKey };
      if (anyMatch(doc, config.waitingSelectors ?? [])) return { ...base, state: 'WAITING', confidence: 'observed' };
      if (isWorking(doc, config)) return { ...base, state: 'WORKING', confidence: 'observed' };
      const idle = typeof config.idleSelectors === 'function' ? config.idleSelectors(url) : config.idleSelectors;
      if (anyMatch(doc, idle)) {
        const hold = config.idleHoldMs === undefined ? {} : { holdMs: config.idleHoldMs };
        return { ...base, ...hold, state: 'IDLE', confidence: 'observed' };
      }
      return { ...base, state: 'UNKNOWN', confidence: 'unknown' };
    },
  };
}

function anyMatch(doc: Document, selectors: readonly string[]): boolean {
  return selectors.some((s) => doc.querySelector(s) !== null);
}

function isWorking(doc: Document, config: SiteConfig): boolean {
  if (anyMatch(doc, config.workingSelectors)) return true;
  const re = config.workingButtonLabel;
  if (!re) return false;
  for (const b of Array.from(doc.querySelectorAll('button[aria-label]'))) {
    if (b instanceof HTMLButtonElement && b.disabled) continue;
    if (re.test(b.getAttribute('aria-label') ?? '')) return true;
  }
  return false;
}
