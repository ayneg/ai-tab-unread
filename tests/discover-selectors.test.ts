import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

it('discovery helper reports markers (EN/JA) but no text, titles, full labels or ids', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  window.history.replaceState(null, '', '/agents/SECRET-ID?selectedId=SECRET-2');
  document.body.innerHTML =
    '<p>SECRET</p><form><textarea></textarea><button aria-label="Options for SECRET">x</button><span id="s"></span></form>';
  new Function(readFileSync('scripts/discover-selectors.js', 'utf8'))();
  const slot = document.getElementById('s');
  if (!slot) throw new Error('missing slot');
  slot.innerHTML =
    '<button aria-label="SECRETを停止" data-testid="stop-SECRET123">x</button><button aria-label="Stop SECRET">x</button><i class="animate-spin" data-state="running"></i><i data-status="SECRET"></i>';
  await new Promise((r) => setTimeout(r, 200));
  const g = globalThis as unknown as { aiTabUnreadStop: () => void; aiTabUnreadReport: () => string };
  g.aiTabUnreadStop();
  log.mockRestore();
  const [idle = '', working = ''] = g.aiTabUnreadReport().split('\n');
  expect(idle).toContain('"stopButtons":[]');
  expect(working).toContain('stop:停止 len9 enabled testid=stop-*');
  expect(working).toContain('stop:Stop len11 enabled');
  expect(working).toContain('animate-spin');
  expect(working).toContain('"query":["selectedId"]');
  expect(working).toContain('"data-state=running":1,"data-status=*":1');
  expect(working).toContain('/agents/<id>');
  expect(idle + working).not.toContain('SECRET');
});
