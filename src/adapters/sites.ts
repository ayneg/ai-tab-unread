/**
 * Site adapters for P0 targets.
 *
 * VERIFICATION STATUS (2026-12-24): Claude Code Web and Cursor Web Agents
 * markers each come from one recorded live run; Claude chat's are UNVERIFIED
 * candidates. Cursor Projects and ChatGPT: see the notes at their adapters.
 * Until the E2E checklist passes, these adapters must not be advertised as supported.
 * When no selector matches, adapters report UNKNOWN, which never produces an
 * unread mark (fail-safe).
 */

import { createDomAdapter, isRendered } from './dom-adapter.ts';
import { nameFrom, nameOf } from '../core/thread-name.ts';
import type { Label, SiteAdapter } from '../core/types.ts';

const STOP_LABEL = /^\s*(stop|interrupt|cancel)\b/i;

/** Kept short: longer labels may contain an agent's title. English is not verified. */
const SHORT_STOP_LABEL = /^\s*stop\b.{0,12}$|^.{0,5}停止.{0,5}$/i;

const pathId = (url: URL, prefix: string): string | undefined => {
  const m = new RegExp(`^${prefix}/([A-Za-z0-9_-]+)`).exec(url.pathname);
  return m?.[1];
};

/** /code/project/<id>. A thread opened in it only adds a query: the project's own page stays beside it. */
const codeProjectId = (url: URL): string | undefined => pathId(url, '/code/project');
/** Pages of the site, not sessions. */
const CODE_PAGES = new Set(['project', 'projects', 'sessions', 'routines']);

/**
 * Sessions, live pages 2027-01-01/02 (nine of them): the title is always "Claude Code".
 * The heading holds the name as its label. The sidebar's current row links to
 * the session and starts with the same name, on a line of its own; it stays in
 * the document when the sidebar is closed or the tab is hidden. When the user
 * moves on, the row changes first, then the address and the heading.
 * So: a row for another address, or one with another name, means no name.
 * Projects, live pages 2027-01-02 (two of them): the title is "<name> - Claude Code"; the rows are the same.
 */
function codeLabel(doc: Document, url: URL): Label | undefined {
  const text = codeProjectId(url) === undefined ? sessionHeading(doc) : nameFrom(doc.title);
  if (!text) return undefined;
  const rows = currentRows(doc);
  if (rows.length === 0) return { text, confirmed: false };
  // Only this row's first line is used; the rest of it is state and environment.
  const nameOfRow = (row: HTMLAnchorElement): string => (row.innerText ?? row.textContent ?? '').trim().split('\n')[0]?.trim() ?? '';
  const same = (row: HTMLAnchorElement): boolean => row.pathname === url.pathname && nameOf(nameOfRow(row)) === nameOf(text);
  return rows.every(same) ? { text, confirmed: true } : undefined;
}

function sessionHeading(doc: Document): string | undefined {
  const headings = Array.from(doc.querySelectorAll('[data-title-lead] h2[aria-label]')).filter(isShown);
  return headings.length === 1 ? headings[0]?.getAttribute('aria-label')?.trim() : undefined;
}

/**
 * The sidebar has a pinned project twice. One of the rows can be in a folded part
 * (seen live 2027-01-02): without a layout its icon's character sticks to the name.
 */
const currentRows = (doc: Document): HTMLAnchorElement[] => Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[data-row-main-button][aria-current="page"]')).filter(isRendered);

const isShown = (e: Element): boolean => e.closest('[hidden], [aria-hidden="true"], [inert]') === null && isRendered(e);

export const claudeCode = createDomAdapter({
  id: 'claude-code-web',
  matches: (u) => u.hostname === 'claude.ai' && (u.pathname === '/code' || u.pathname.startsWith('/code/')),
  conversationKey: (u) => {
    const project = codeProjectId(u);
    if (project) return `claude-code-project:${project}`;
    const id = pathId(u, '/code');
    return id && !CODE_PAGES.has(id) ? `claude-code:${id}` : undefined;
  },
  // Live recording 2026-12-24: aria-busy="true" spans the whole run, while
  // data-is-streaming comes and goes within it. A stop-like button is enabled
  // even when idle, so button labels must NOT count as WORKING here.
  // Live recording 2026-12-31 (Japanese UI): this attribute is there exactly
  // while a permission prompt, a question with choices or a plan waits for the
  // user, also in a hidden tab, and does not depend on the language. aria-busy
  // stays "true" meanwhile. Other kinds of waiting are not recorded.
  // Live recording 2027-01-02, projects: an empty place for this card is always
  // there. A question is another card: it has this attribute until it is
  // answered, and the page is no longer busy while it waits.
  label: codeLabel,
  waitingSelectors: (u) => ['[data-approval-card-root]', ...(codeProjectId(u) ? ['[data-open-decision]'] : [])],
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

const TURN_STATE = 'data-talvt-turn-state';
/** /c/<id>, also inside a GPT or project: /g/<id>/c/<id>. Anything else after /c/ is not an id. */
const chatGptId = (url: URL): string | undefined => /^(?:\/g\/[^/]+)?\/c\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)?.[1];

/**
 * ChatGPT. Live page 2026-12-28/29 (Japanese UI): every answered turn in 18
 * open conversations was "complete"; one recorded run, in a hidden tab, was
 * "in_progress" from the first answer to the end without a gap. The names do
 * not depend on the language. aria-busy is always present in the sidebar, so it
 * must NOT be used. Its icons are links in the page and data:
 * images load. Thinking, tools, stopping and errors are not recorded: any other
 * value is UNKNOWN.
 */
export const chatGpt: SiteAdapter = {
  id: 'chatgpt',
  // The whole site, as it moves between pages without loading them. Codex, settings and the like read as UNKNOWN.
  matches: (u) => u.hostname === 'chatgpt.com',
  read(doc, url) {
    const id = chatGptId(url);
    const base = id === undefined ? {} : { conversationKey: `chatgpt:${id}` };
    const turns = doc.querySelectorAll(`[${TURN_STATE}]`);
    const last = turns[turns.length - 1]?.getAttribute(TURN_STATE);
    if (last === 'in_progress') return { ...base, state: 'WORKING', confidence: 'observed' };
    const startsChats = url.pathname === '/' || /^\/g\/[^/]+(?:\/project)?\/?$/.test(url.pathname);
    const empty = last === undefined && startsChats && doc.querySelector('form [contenteditable="true"], form textarea') !== null;
    if (last === 'complete' || empty) return { ...base, state: 'IDLE', confidence: 'observed' };
    return { ...base, state: 'UNKNOWN', confidence: 'unknown' };
  },
};

export const SITE_ADAPTERS: readonly SiteAdapter[] = [claudeCode, claudeChat, cursorAgents, cursorProjects, chatGpt];

export function adapterFor(url: URL): SiteAdapter | undefined {
  return SITE_ADAPTERS.find((a) => a.matches(url));
}
