/**
 * Content script for claude.ai, cursor.com/agents, cursor.com/projects and,
 * if the user has turned it on, chatgpt.com.
 * No network requests. Reports completions to the extension's own worker. Nothing on the page, not even its
 * address, is looked at before the user has agreed (src/consent).
 */

import { adapterFor } from '../adapters/sites.ts';
import { chromeConsentStore, runWithConsent } from '../consent/consent.ts';
import { TabController } from '../core/controller.ts';
import { FaviconController, createCanvasBadgeRenderer } from '../core/favicon.ts';
import { ThreadName, type NameSource } from '../core/thread-name.ts';
import type { SiteAdapter } from '../core/types.ts';
import { installDevDiagnostics } from '../dev/diagnostics.ts';
import { isDescribe, isIsOpen, type Described } from '../notify/messages.ts';
import { CompletionReporter } from '../notify/reporter.ts';
import { chatGptConsent } from '../sites/chatgpt.ts';
import { serviceOf } from '../sites/services.ts';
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
  const service = serviceOf(location.hostname);
  const names = new ThreadName();
  const source = (url: URL): NameSource => {
    const adapter = adapterFor(url);
    return adapter?.label ? { label: adapter.label(document, url) } : { title: document.title };
  };
  /** Undefined if the page has moved on to another conversation and that has not been noticed yet. */
  const currentName = (): string | undefined => {
    const url = new URL(location.href);
    const key = adapterFor(url)?.read(document, url).conversationKey;
    return key === controller.snapshot.conversationKey ? names.get(key, source(url)) : undefined;
  };
  const favicon = new FaviconController(document, createCanvasBadgeRenderer(document));
  const unread = new UnreadSync(chromeUnreadStore, (value) => controller.mark(value));
  const reporter = new CompletionReporter(chromeUnreadStore.idOf, (message) => {
    const name = currentName();
    return chrome.runtime.sendMessage({ ...message, ...(name === undefined ? {} : { name }) });
  });
  const controller = new TabController({
    win: window,
    adapter: router,
    favicon,
    onState: (state) => {
      names.update(state.conversationKey, source(new URL(location.href)));
      unread.update(state);
      reporter.update(state);
    },
  });
  // A click on a notification: is that conversation still open here? The list of unread conversations: which one is open?
  const onMessage = (message: unknown, sender: chrome.runtime.MessageSender, respond: (answer: boolean | Described | undefined) => void): true | undefined => {
    if (sender.id !== chrome.runtime.id) return;
    if (isDescribe(message)) {
      const name = currentName();
      void reporter.currentId().then((id) => respond(id === undefined || !service ? undefined : { id, service, ...(name === undefined ? {} : { name }) }));
      return true;
    }
    if (!isIsOpen(message)) return;
    void reporter.currentId().then((id) => respond(id === message.id));
    return true;
  };
  chrome.runtime.onMessage.addListener(onMessage);
  let stopDiagnostics = nothing;
  function stop(): void {
    unread.stop();
    reporter.stop();
    chrome.runtime?.onMessage?.removeListener(onMessage);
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

void runWithConsent(location.hostname === 'chatgpt.com' ? chatGptConsent(chromeConsentStore) : chromeConsentStore, start);
