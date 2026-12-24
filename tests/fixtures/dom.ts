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
/** Cursor Web Agents: aria-busy is set even when idle (live recording 2026-12-24, Japanese UI). */
export const cursorWeb = (label?: string): string =>
  `<main><div aria-busy="true"></div><textarea></textarea>${label === undefined ? '' : `<button aria-label="${label}">■</button>`}</main>`;
export const loadingShell = '<main><div class="spinner"></div></main>';
export const unrelatedStopWord = '<main><textarea></textarea><button aria-label="Unstoppable mode">x</button></main>';
