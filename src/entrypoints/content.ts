/**
 * Content script for claude.ai, cursor.com/agents and cursor.com/projects.
 * No network requests and no messaging. Nothing on the page, not even its
 * address, is looked at before the user has agreed (src/consent).
 */

import { adapterFor } from '../adapters/sites.ts';
import { chromeConsentStore, runWithConsent } from '../consent/consent.ts';
import { TabController } from '../core/controller.ts';
import { FaviconController, createCanvasBadgeRenderer } from '../core/favicon.ts';
import type { SiteAdapter } from '../core/types.ts';
import { installDevDiagnostics } from '../dev/diagnostics.ts';
import { chromeUnreadStore } from '../unread/store.ts';
import { UnreadSync } from '../unread/sync.ts';

const nothing = (): void => undefined;

function start(): () => void {
  if (!document.body) return nothing;
  // The manifest only injects on known hosts; within them, pick the
  // adapter per current URL so SPA moves between /chat and /code work.
  if (!adapterFor(new URL(location.href))) return nothing;
  const router: SiteAdapter = {
    id: 'router',
    matches: (u) => {
      // Removed, disabled or updated: withdrawal can no longer reach this
      // script, so it must not go on. Reloading the tab starts the new one.
      if (!chrome.runtime?.id) {
        queueMicrotask(stop);
        return false;
      }
      return adapterFor(u) !== undefined;
    },
    read: (doc, u) => adapterFor(u)?.read(doc, u) ?? { state: 'UNKNOWN', confidence: 'unknown' },
  };
  const favicon = new FaviconController(document, createCanvasBadgeRenderer(document));
  const unread = new UnreadSync(chromeUnreadStore, (value) => controller.mark(value));
  const controller = new TabController({ win: window, adapter: router, favicon, onState: (state) => unread.update(state) });
  let stopDiagnostics = nothing;
  function stop(): void {
    unread.stop();
    controller.stop();
    stopDiagnostics();
  }
  controller.start();
  if (__DEV__) {
    stopDiagnostics = installDevDiagnostics({
      doc: document,
      build: __BUILD__,
      adapterId: () => adapterFor(new URL(location.href))?.id ?? 'none',
      state: () => controller.snapshot,
      favicon,
      print: (line) => console.info(line),
    });
  }
  return stop;
}

void runWithConsent(chromeConsentStore, start);
