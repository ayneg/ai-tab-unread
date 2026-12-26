/**
 * Site adapters for P0 targets.
 *
 * VERIFICATION STATUS (2026-12-24): Claude Code Web and Cursor Web Agents
 * markers each come from one recorded live run; Claude chat's are UNVERIFIED
 * candidates. Cursor Projects: see the note at its adapter.
 * Until the E2E checklist passes, these adapters must not be advertised as supported.
 * When no selector matches, adapters report UNKNOWN, which never produces an
 * unread mark (fail-safe).
 */

import { createDomAdapter } from './dom-adapter.ts';
import type { SiteAdapter } from '../core/types.ts';

const STOP_LABEL = /^\s*(stop|interrupt|cancel)\b/i;

/** Kept short: longer labels may contain an agent's title. English is not verified. */
const SHORT_STOP_LABEL = /^\s*stop\b.{0,12}$|^.{0,5}停止.{0,5}$/i;

const pathId = (url: URL, prefix: string): string | undefined => {
  const m = new RegExp(`^${prefix}/([A-Za-z0-9_-]+)`).exec(url.pathname);
  return m?.[1];
};

export const claudeCode = createDomAdapter({
  id: 'claude-code-web',
  matches: (u) => u.hostname === 'claude.ai' && (u.pathname === '/code' || u.pathname.startsWith('/code/')),
  conversationKey: (u) => {
    const id = pathId(u, '/code');
    return id ? `claude-code:${id}` : undefined;
  },
  // Live recording 2026-12-24: aria-busy="true" spans the whole run, while
  // data-is-streaming comes and goes within it. A stop-like button is enabled
  // even when idle, so button labels must NOT count as WORKING here.
  workingSelectors: ['[aria-busy="true"]', '[data-is-streaming="true"]'],
  idleSelectors: ['[contenteditable="true"]', 'textarea'],
});

export const claudeChat = createDomAdapter({
  id: 'claude-chat',
  matches: (u) => u.hostname === 'claude.ai' && !claudeCode.matches(u),
  conversationKey: (u) => {
    const id = pathId(u, '/chat');
    return id ? `claude-chat:${id}` : undefined;
  },
  workingSelectors: ['[data-is-streaming="true"]', 'button[aria-label="Stop response"]'],
  workingButtonLabel: STOP_LABEL,
  idleSelectors: ['[contenteditable="true"]', 'textarea'],
});

export const cursorAgents = createDomAdapter({
  id: 'cursor-web-agents',
  matches: (u) =>
    (u.hostname === 'cursor.com' || u.hostname === 'www.cursor.com') &&
    (u.pathname === '/agents' || u.pathname.startsWith('/agents/')),
  conversationKey: (u) => {
    const id = pathId(u, '/agents');
    return id ? `cursor-agent:${id}` : undefined;
  },
  // Live recording 2026-12-24 (Japanese UI): a stop button with a 5-character
  // label exists exactly while the agent runs. aria-busy="true" is present
  // even when idle, so it must NOT count here.
  workingSelectors: [],
  workingButtonLabel: SHORT_STOP_LABEL,
  idleSelectors: ['[contenteditable="true"]', 'textarea'],
});

/** /projects/<id>[/<worker>]; the words are pages of the site, not projects. */
const projectPath = (url: URL): { id: string; worker: boolean } | undefined => {
  const m = /^\/projects\/(?!(?:new|join|templates)(?:\/|$))([A-Za-z0-9_-]+)(\/[^/]+)?/.exec(url.pathname);
  return m?.[1] ? { id: m[1], worker: m[2] !== undefined } : undefined;
};
const AGENTS_PILL = '[data-component="agents-pill"]';

export const cursorProjects = createDomAdapter({
  id: 'cursor-projects',
  matches: (u) =>
    (u.hostname === 'cursor.com' || u.hostname === 'www.cursor.com') &&
    (u.pathname === '/projects' || u.pathname.startsWith('/projects/')),
  // One key per project: opening one of its workers is not another conversation.
  conversationKey: (u) => {
    const project = projectPath(u);
    return project && `cursor-project:${project.id}`;
  },
  // Live page 2026-12-26 (Japanese UI): while only a child agent works there is
  // no stop button. The pill above the message box then holds "running-dots".
  // These names do not depend on the language. The project's own row in the
  // sidebar showed "finished" at that moment, so it must NOT be used, and other
  // rows and links have running-dots of their own.
  workingSelectors: [`${AGENTS_PILL} [data-component="running-dots"]`],
  workingButtonLabel: SHORT_STOP_LABEL,
  // On a worker's page a message box says nothing about the other agents.
  idleSelectors: (u) => (projectPath(u)?.worker ? [AGENTS_PILL] : ['[contenteditable="true"]', 'textarea']),
  // Handover between parent and children. The real gap has not been measured.
  idleHoldMs: 5000,
});

export const SITE_ADAPTERS: readonly SiteAdapter[] = [claudeCode, claudeChat, cursorAgents, cursorProjects];

export function adapterFor(url: URL): SiteAdapter | undefined {
  return SITE_ADAPTERS.find((a) => a.matches(url));
}
