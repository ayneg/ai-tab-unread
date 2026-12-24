/** Local PoC driver: fake chat UI + the real core (controller, favicon, state machine). */
import { createDomAdapter } from '../src/adapters/dom-adapter.ts';
import { TabController } from '../src/core/controller.ts';
import { FaviconController, createCanvasBadgeRenderer } from '../src/core/favicon.ts';

// PoC-only knob for headless smoke checks: pretend the window is never focused.
// Real visibility handling is exercised manually (see docs/E2E-CHECKLIST.md).
if (new URLSearchParams(location.search).get('simulateUnfocused') === '1') {
  document.hasFocus = () => false;
}

const RUN_SECONDS = Number(new URLSearchParams(location.search).get('secs') ?? '8');
const secs = document.getElementById('secs');
if (secs) secs.textContent = String(RUN_SECONDS);

const adapter = createDomAdapter({
  id: 'poc',
  matches: () => true,
  conversationKey: () => 'poc:1',
  workingSelectors: ['button[aria-label="Stop response"]'],
  idleSelectors: ['#composer'],
});

const controls = document.getElementById('controls');
const statusEl = document.getElementById('status');

function renderIdle(): void {
  if (!controls) return;
  controls.innerHTML = '<button id="start" aria-label="Send message">Start</button>';
  document.getElementById('start')?.addEventListener('click', startRun);
}

function startRun(): void {
  if (!controls) return;
  controls.innerHTML = '<button aria-label="Stop response">Stop (working…)</button>';
  setTimeout(renderIdle, RUN_SECONDS * 1000);
}

const controller = new TabController({
  win: window,
  adapter,
  favicon: new FaviconController(document, createCanvasBadgeRenderer(document)),
  debounceMs: 200,
  onState: (s, e) => {
    if (statusEl) {
      statusEl.textContent =
        `last event : ${e.type}\nruntime    : ${s.runtime}\nunread     : ${s.unread}\n` +
        `observed   : ${s.observed}\ncompletions: ${s.eventSeq}\nat         : ${new Date().toLocaleTimeString()}`;
    }
  },
});

renderIdle();
controller.start();
// ?autostart=1 starts a run immediately (used by the headless smoke check).
if (new URLSearchParams(location.search).get('autostart') === '1') startRun();
