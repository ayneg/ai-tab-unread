/**
 * Dev build only (`npm run build:dev`): compiled out of the release build.
 *
 * In the page console:
 *   aiTab = (c) => { new Image().src = 'data:,'; document.dispatchEvent(new CustomEvent('ai-tab-unread-dev', { detail: c })) }
 *   aiTab('status')
 * Commands: 'unread' | 'working' | 'waiting' | 'clear' force the favicon, without touching
 * the detected state; 'auto' returns to the detected state; 'status' reports.
 *
 * Chrome drops a favicon that the page's CSP forbids without any event, so the
 * snippet also loads an empty data: image: that one does raise an event.
 *
 * The report holds the build, detected state and icon attributes other than
 * href. No URL, conversation key, label or page text.
 */

import { indicatorOf, type Indicator, type TabState } from '../core/state-machine.ts';
import type { FaviconController } from '../core/favicon.ts';

export const DEV_EVENT = 'ai-tab-unread-dev';

export interface DevDeps {
  doc: Document;
  build: string;
  adapterId: () => string;
  state: () => TabState;
  favicon: Pick<FaviconController, 'setIndicator' | 'shown'>;
  print: (line: string) => void;
}

const FORCE: Readonly<Record<string, Indicator>> = { unread: 'unread', working: 'working', waiting: 'waiting', clear: 'none' };

export function installDevDiagnostics(deps: DevDeps): () => void {
  const { doc, favicon, print } = deps;
  let blockedDataImages = 0;

  const report = (): void => {
    const s = deps.state();
    const icons = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel~="icon" i]')).map((l) => ({
      type: l.getAttribute('type'),
      sizes: l.getAttribute('sizes'),
      badged: (l.getAttribute('href') ?? '').startsWith('data:image/png'),
    }));
    print(
      `[ai-tab-unread] ${JSON.stringify({
        build: deps.build,
        adapter: deps.adapterId(),
        runtime: s.runtime,
        trusted: s.trusted,
        unread: s.unread,
        observed: s.observed,
        completions: s.eventSeq,
        detected: indicatorOf(s),
        shown: favicon.shown,
        icons,
        // >0 means the page's CSP rejected data: images: no dot can be drawn.
        blockedDataImages,
      })}`,
    );
  };

  const onCommand = (e: Event): void => {
    const command = String((e as CustomEvent<unknown>).detail);
    const forced = FORCE[command] ?? (command === 'auto' ? indicatorOf(deps.state()) : undefined);
    const applied = forced === undefined ? Promise.resolve() : favicon.setIndicator(forced);
    void applied.then(() => setTimeout(report, 100));
  };
  const onViolation = (e: SecurityPolicyViolationEvent): void => {
    if (e.effectiveDirective === 'img-src' && e.blockedURI.startsWith('data')) blockedDataImages++;
  };
  doc.addEventListener(DEV_EVENT, onCommand);
  doc.addEventListener('securitypolicyviolation', onViolation);
  print(`[ai-tab-unread] dev build ${deps.build}`);
  return () => {
    doc.removeEventListener(DEV_EVENT, onCommand);
    doc.removeEventListener('securitypolicyviolation', onViolation);
  };
}
