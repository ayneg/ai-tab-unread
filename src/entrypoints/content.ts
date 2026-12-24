/**
 * Content script for claude.ai and cursor.com/agents.
 * No network requests, no storage, no messaging: everything stays in the tab.
 */

import { adapterFor } from '../adapters/sites.ts';
import { TabController } from '../core/controller.ts';
import { FaviconController, createCanvasBadgeRenderer } from '../core/favicon.ts';
import type { SiteAdapter } from '../core/types.ts';
import { installDevDiagnostics } from '../dev/diagnostics.ts';

function main(): void {
  if (!document.body) return;
  // The manifest only injects on known hosts; within them, pick the
  // adapter per current URL so SPA moves between /chat and /code work.
  if (!adapterFor(new URL(location.href))) return;
  const router: SiteAdapter = {
    id: 'router',
    matches: (u) => adapterFor(u) !== undefined,
    read: (doc, u) => adapterFor(u)?.read(doc, u) ?? { state: 'UNKNOWN', confidence: 'unknown' },
  };
  const favicon = new FaviconController(document, createCanvasBadgeRenderer(document));
  const controller = new TabController({ win: window, adapter: router, favicon });
  controller.start();
  if (__DEV__) {
    installDevDiagnostics({
      doc: document,
      build: __BUILD__,
      adapterId: () => adapterFor(new URL(location.href))?.id ?? 'none',
      state: () => controller.snapshot,
      favicon,
      print: (line) => console.info(line),
    });
  }
}

main();
