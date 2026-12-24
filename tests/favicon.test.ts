import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLORS, FaviconController, dotOnlySvg } from '../src/core/favicon.ts';

const BADGE = 'data:image/png;base64,BADGE';
const render = async (src: string): Promise<string> => `${BADGE}#${src.length}`;
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('FaviconController', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });
  afterEach(() => {
    document.head.innerHTML = '';
  });

  it('badges every icon link and restores exact originals', async () => {
    document.head.innerHTML =
      '<link rel="icon" href="https://example.test/a.png"><link rel="shortcut icon" href="https://example.test/b.ico">';
    const fc = new FaviconController(document, render);
    await fc.setIndicator('unread');
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    expect(links.every((l) => l.href.startsWith(BADGE))).toBe(true);
    await fc.setIndicator('none');
    expect(links.map((l) => l.href)).toEqual(['https://example.test/a.png', 'https://example.test/b.ico']);
  });

  it('restores a relative href attribute verbatim', async () => {
    document.head.innerHTML = '<link rel="icon" href="/favicon.ico?v=1">';
    const fc = new FaviconController(document, render);
    await fc.setIndicator('unread');
    await fc.setIndicator('none');
    expect(document.querySelector('link')?.getAttribute('href')).toBe('/favicon.ico?v=1');
  });

  it('keeps a favicon the site set in the same tick as the restore', async () => {
    document.head.innerHTML = '<link rel="icon" href="https://example.test/a.png">';
    const fc = new FaviconController(document, render);
    await fc.setIndicator('unread');
    const link = document.querySelector('link');
    if (link) link.href = 'https://example.test/new.png';
    await fc.setIndicator('none');
    expect(link?.href).toBe('https://example.test/new.png');
  });

  it('creates a temporary link when the page has none and removes it on restore', async () => {
    const fc = new FaviconController(document, render);
    await fc.setIndicator('unread');
    expect(document.querySelectorAll('link[data-ai-tab-unread]').length).toBe(1);
    await fc.setIndicator('none');
    expect(document.querySelectorAll('link').length).toBe(0);
  });

  it('re-applies when the SPA swaps the favicon, and restores the new original', async () => {
    document.head.innerHTML = '<link rel="icon" href="https://example.test/a.png">';
    const fc = new FaviconController(document, render);
    await fc.setIndicator('unread');
    const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (!link) throw new Error('missing link');
    link.href = 'https://example.test/new.png';
    await flush();
    await flush();
    expect(link.href.startsWith(BADGE)).toBe(true);
    await fc.setIndicator('none');
    expect(link.href).toBe('https://example.test/new.png');
  });

  it('does not loop on its own writes', async () => {
    document.head.innerHTML = '<link rel="icon" href="https://example.test/a.png">';
    let calls = 0;
    const fc = new FaviconController(document, async (s) => {
      calls++;
      return render(s);
    });
    await fc.setIndicator('unread');
    for (let i = 0; i < 5; i++) await flush();
    expect(calls).toBe(1);
    fc.dispose();
  });

  it('setIndicator is idempotent', async () => {
    document.head.innerHTML = '<link rel="icon" href="https://example.test/a.png">';
    const fc = new FaviconController(document, render);
    await fc.setIndicator('none');
    expect(document.querySelector<HTMLLinkElement>('link')?.href).toBe('https://example.test/a.png');
  });

  const attrs = (l: Element | null): (string | null | undefined)[] => ['href', 'type', 'sizes'].map((a) => l?.getAttribute(a));

  it('sets type and sizes to match the PNG badge and restores all attributes', async () => {
    const html =
      '<link rel="icon" type="image/svg+xml" sizes="any" href="/a.svg"><link rel="icon" href="b.ico" data-x="1"><link rel="apple-touch-icon" href="/t.png">';
    document.head.innerHTML = html;
    const before = document.head.innerHTML;
    const fc = new FaviconController(document, render);
    await fc.setIndicator('working');
    for (const l of Array.from(document.querySelectorAll('link[rel="icon"]'))) {
      expect(attrs(l).slice(1)).toEqual(['image/png', '32x32']);
    }
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')).toBe('/t.png');
    await fc.setIndicator('unread');
    await fc.setIndicator('none');
    expect(document.head.innerHTML).toBe(before);
  });

  it('working -> unread redraws in the other color from the same original', async () => {
    document.head.innerHTML = '<link rel="icon" href="https://example.test/a.png">';
    const seen: string[][] = [];
    const fc = new FaviconController(document, async (src, color) => {
      seen.push([src, color]);
      return `data:image/png;base64,${color}`;
    });
    await fc.setIndicator('working');
    await fc.setIndicator('unread');
    expect(seen).toEqual([
      ['https://example.test/a.png', COLORS.working],
      ['https://example.test/a.png', COLORS.unread],
    ]);
    expect(document.querySelector('link')?.getAttribute('href')).toContain(COLORS.unread);
    fc.dispose();
  });

  it('a slow render that was superseded never wins', async () => {
    document.head.innerHTML = '<link rel="icon" href="/a.png">';
    const done: Record<string, () => void> = {};
    const fc = new FaviconController(
      document,
      (_src, color) => new Promise((ok) => (done[color] = () => ok(`data:image/png;base64,${color}`))),
    );
    const first = fc.setIndicator('working');
    const second = fc.setIndicator('unread');
    done[COLORS.unread]?.();
    await second;
    done[COLORS.working]?.();
    await first;
    expect(document.querySelector('link')?.getAttribute('href')).toContain(COLORS.unread);
    const third = fc.setIndicator('none');
    await third;
    expect(document.querySelector('link')?.getAttribute('href')).toBe('/a.png');
  });

  it('gives a link the site removes its own attributes back, and badges the replacement', async () => {
    document.head.innerHTML = '<link rel="icon" href="/a.png">';
    const fc = new FaviconController(document, render);
    await fc.setIndicator('unread');
    const old = document.querySelector('link');
    old?.remove();
    document.head.insertAdjacentHTML('beforeend', '<link rel="icon" type="image/x-icon" href="/b.ico">');
    await flush();
    await flush();
    expect(attrs(old)).toEqual(['/a.png', null, null]);
    expect(document.querySelector('link')?.href.startsWith(BADGE)).toBe(true);
    await fc.setIndicator('none');
    expect(attrs(document.querySelector('link'))).toEqual(['/b.ico', 'image/x-icon', null]);
  });

  it('dot-only fallback is a valid svg data URL', () => {
    expect(dotOnlySvg('#f00')).toMatch(/^data:image\/svg\+xml,/);
  });
});
