/**
 * Artificial DOM fixtures. Hand-written, NOT captured from live sites, and
 * contain no conversation text, account data, or tokens. They encode the
 * candidate (unverified) selectors from src/adapters/sites.ts.
 */
export const composerIdle = '<main><div contenteditable="true"></div><button aria-label="Send message">Send</button></main>';
export const claudeStreaming =
  '<main><div data-is-streaming="true"></div><div contenteditable="true"></div><button aria-label="Stop response">■</button></main>';
export const genericStopButton = '<main><textarea></textarea><button aria-label="Stop">■</button></main>';
export const disabledStopButton = '<main><textarea></textarea><button aria-label="Stop" disabled>■</button></main>';
/** Claude Code Web: a stop-like button is always present (live recording 2026-12-24). */
export const codeWeb = (busy: boolean, streaming: boolean): string =>
  `<main><div aria-busy="${busy}"></div><div data-is-streaming="${streaming}"></div><textarea></textarea><button aria-label="Stop">■</button></main>`;
/** What Claude Code Web shows while it waits for the user (live recording 2026-12-31): attributes only. */
export const codeCards = {
  permission: '<div role="group" data-approval-card-root data-approval-prompt><button data-approval-deny>x</button><button data-approval-primary>x</button></div>',
  question: '<div data-approval-card-root><div role="group" data-approval-card-root data-question-stop-on-card><form></form></div></div>',
  plan: '<div data-approval-card-root data-approval-prompt data-plan-card><button data-approval-deny>x</button></div>',
};
/** Claude Code projects (live recording 2027-01-02), attributes only. */
export const codeProject = {
  /** Always in the page, without content and not rendered. */
  emptyCard: '<div data-approval-stack><div data-approval-card-root></div></div>',
  question: '<div data-testid="decision-card" data-open-decision="x"><div data-deciding-card><button type="button" data-cds-option="0">x</button></div></div>',
  answered: '<div data-testid="decision-card" data-state="x"><p>x</p></div>',
};
/** Cursor Web Agents: aria-busy is set even when idle (live recording 2026-12-24, Japanese UI). */
export const cursorWeb = (label?: string): string =>
  `<main><div aria-busy="true"></div><textarea></textarea>${label === undefined ? '' : `<button aria-label="${label}">■</button>`}</main>`;
export const loadingShell = '<main><div class="spinner"></div></main>';
export const unrelatedStopWord = '<main><textarea></textarea><button aria-label="Unstoppable mode">x</button></main>';
/**
 * Cursor Projects (live page 2026-12-26, Japanese UI): `running` agents in the
 * pill above the message box, none = no pill (assumed, not seen live).
 * `idlePill` = a pill without running dots. The sidebar and links have dots of
 * their own.
 */
export const cursorProject = (o: { running?: number; stop?: string; idlePill?: boolean; composer?: boolean; en?: boolean } = {}): string => {
  const dots = '<span aria-hidden="true" data-component="running-dots"></span>';
  const word = o.en ? 'Working' : '作業中';
  const pill = o.running
    ? `<button data-component="agents-pill" aria-label="${o.en ? 'Agents' : 'エージェント'}, ${word} ${o.running}"><span>${dots}</span><span>${word}</span><span data-pill-count>${o.running}</span></button>`
    : o.idlePill
      ? '<button data-component="agents-pill"><span></span></button>'
      : '';
  return `<nav><a data-sidebar-row-trigger href="/projects/other"><span role="img" aria-label="進行中">${dots}</span></a>
    <a data-sidebar-row-trigger href="/projects/p1"><span role="img" aria-label="完了"></span></a></nav>
    <main><div aria-busy="true"></div><a data-component="link-chip" data-link-kind="agent" href="/agents/bc-1">${dots}</a>${pill}
    ${o.composer === false ? '' : '<div contenteditable="true"></div>'}${o.stop ? `<button aria-label="${o.stop}">■</button>` : ''}</main>`;
};
