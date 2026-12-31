import { afterEach, expect, it, vi } from 'vitest';
import { FaviconController } from '../src/core/favicon.ts';
import { initialState } from '../src/core/state-machine.ts';
import { DEV_EVENT, installDevDiagnostics } from '../src/dev/diagnostics.ts';

let uninstall: (() => void) | undefined;
afterEach(() => uninstall?.());

it('dev commands force and clear the icon, and reports leak no URL, key or href', async () => {
  window.history.replaceState(null, '', '/code/SECRET-ID');
  document.head.innerHTML = '<link rel="icon" type="image/svg+xml" href="/SECRET.svg">';
  const before = document.head.innerHTML;
  const out: string[] = [];
  const favicon = new FaviconController(document, async () => 'data:image/png;base64,B');
  uninstall = installDevDiagnostics({
    doc: document,
    build: 'dev abc123',
    adapterId: () => 'claude-code-web',
    state: () => ({ ...initialState(true), conversationKey: 'claude-code:SECRET-ID' }),
    favicon,
    print: (l) => out.push(l),
  });
  const send = async (detail: string): Promise<string> => {
    const n = out.length;
    document.dispatchEvent(new CustomEvent(DEV_EVENT, { detail }));
    await vi.waitFor(() => expect(out.length).toBe(n + 1));
    return out.at(-1) ?? '';
  };
  expect(await send('unread')).toContain('"shown":"unread","icons":[{"type":"image/png","sizes":"32x32","badged":true}]');
  expect(await send('working')).toContain('"shown":"working"');
  expect(await send('waiting')).toContain('"shown":"waiting"');
  expect(await send('clear')).toContain('"shown":"none"');
  expect(document.head.innerHTML).toBe(before);
  expect(await send('auto')).toContain('"detected":"none"');
  expect(await send('status')).toContain('dev abc123');
  expect(out.join('\n')).not.toContain('SECRET');
});
