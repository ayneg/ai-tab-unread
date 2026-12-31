/**
 * Favicon decoration with exact restore.
 *
 * - While an indicator is shown, every `link[rel~=icon]` gets a badged data:
 *   URL plus the matching `type` and `sizes`. The site's own values of these
 *   attributes are kept verbatim and written back when the indicator goes. If
 *   the page has no icon link, one is created and later removed.
 * - A MutationObserver on <head> notices when the SPA swaps, adds or removes
 *   icon links. Our own writes are taken out of its queue as we make them, so
 *   every record it delivers is a change made by the site.
 */

import type { Indicator } from './state-machine.ts';

/** Draws `originalHref` with a dot in `color`; resolves to a data: URL. */
export type BadgeRenderer = (originalHref: string, color: string) => Promise<string>;

export const COLORS: Readonly<Record<Exclude<Indicator, 'none'>, string>> = {
  working: '#30a46c', // provisional green
  waiting: '#ffc53d',
  unread: '#e5484d',
};

const ICON_SELECTOR = 'link[rel~="icon" i]';
const OWN_ATTR = 'data-ai-tab-unread';
const BADGE_SIZE = 32;
/** About two thirds of the icon's width: larger hides which site it is. */
const DOT_RADIUS = 10;
const MANAGED = ['href', 'type', 'sizes'] as const;
type Managed = (typeof MANAGED)[number];
type Attrs = Record<Managed, string | null>;

const isManaged = (name: string | null): name is Managed => MANAGED.some((m) => m === name);

export class FaviconController {
  /** Links currently carrying our attributes, with the site's own values. */
  private readonly originals = new Map<HTMLLinkElement, Attrs>();
  private created: HTMLLinkElement | undefined;
  private indicator: Indicator = 'none';
  private observer: MutationObserver | undefined;
  private renderToken = 0;
  /** Badges rendered from `badgeSource`, by color. */
  private readonly badges = new Map<string, string>();
  private badgeSource: string | undefined;

  constructor(
    private readonly doc: Document,
    private readonly render: BadgeRenderer,
  ) {}

  get shown(): Indicator {
    return this.indicator;
  }

  async setIndicator(indicator: Indicator): Promise<void> {
    if (indicator === this.indicator) return;
    this.indicator = indicator;
    if (indicator === 'none') {
      this.clear();
    } else {
      this.startObserving();
      await this.apply();
    }
  }

  dispose(): void {
    this.indicator = 'none';
    this.clear();
  }

  private links(): HTMLLinkElement[] {
    return Array.from(this.doc.querySelectorAll<HTMLLinkElement>(ICON_SELECTOR));
  }

  private async apply(): Promise<void> {
    if (this.indicator === 'none') return;
    const color = COLORS[this.indicator];
    // Badge is rendered from the first (primary) original icon.
    const first = this.links().find((l) => l !== this.created);
    const href = first ? (this.originals.get(first)?.href ?? first.getAttribute('href')) : '/favicon.ico';
    const source = this.resolve(href);
    const token = ++this.renderToken;
    if (source !== this.badgeSource) {
      this.badges.clear();
      this.badgeSource = source;
    }
    let badge = this.badges.get(color);
    if (badge === undefined) {
      badge = await this.render(source, color);
      if (token !== this.renderToken) return; // superseded
      this.badges.set(color, badge);
    }
    this.takeSiteChanges();
    if (this.links().length === 0 && this.doc.head) {
      this.created = this.doc.createElement('link');
      this.created.rel = 'icon';
      this.created.setAttribute(OWN_ATTR, '');
      this.doc.head.appendChild(this.created);
    }
    const type = /^data:([^;,]+)/.exec(badge)?.[1] ?? 'image/png';
    const ours: Attrs = { href: badge, type, sizes: type === 'image/png' ? `${BADGE_SIZE}x${BADGE_SIZE}` : 'any' };
    for (const link of this.links()) {
      if (link !== this.created && !this.originals.has(link)) this.originals.set(link, readAttrs(link));
      writeAttrs(link, ours);
    }
    this.observer?.takeRecords(); // our own writes
  }

  private resolve(href: string | null): string {
    if (!href) return '';
    try {
      return new URL(href, this.doc.baseURI).href;
    } catch {
      return '';
    }
  }

  private clear(): void {
    this.renderToken++;
    this.takeSiteChanges();
    this.observer?.disconnect();
    this.observer = undefined;
    this.removeCreated();
    for (const link of Array.from(this.originals.keys())) this.restoreLink(link);
  }

  private restoreLink(link: HTMLLinkElement): void {
    const original = this.originals.get(link);
    if (!original) return;
    this.originals.delete(link);
    writeAttrs(link, original);
  }

  private removeCreated(): void {
    this.created?.remove();
    this.created = undefined;
  }

  private startObserving(): void {
    if (this.observer || !this.doc.head) return;
    this.observer = new MutationObserver((records) => {
      if (this.recordSiteChanges(records)) void this.apply();
    });
    this.observer.observe(this.doc.head, {
      childList: true,
      attributes: true,
      attributeFilter: ['rel', ...MANAGED],
      subtree: true,
    });
  }

  /** Account for site changes the observer has not delivered yet. */
  private takeSiteChanges(): void {
    if (this.observer) this.recordSiteChanges(this.observer.takeRecords());
  }

  /** Remember what the site wrote as the new originals; true if a redraw is needed. */
  private recordSiteChanges(records: MutationRecord[]): boolean {
    let dirty = false;
    for (const r of records) {
      if (r.type === 'attributes' && r.target instanceof HTMLLinkElement) {
        const link = r.target;
        const original = this.originals.get(link);
        if (original && isManaged(r.attributeName)) original[r.attributeName] = link.getAttribute(r.attributeName);
        // No longer an icon: hand it back.
        if (original && !link.matches(ICON_SELECTOR)) this.restoreLink(link);
        if (original || link.matches(ICON_SELECTOR)) dirty = true;
      } else if (r.type === 'childList') {
        for (const n of Array.from(r.addedNodes)) {
          if (n instanceof HTMLLinkElement && n !== this.created && n.matches(ICON_SELECTOR)) dirty = true;
        }
        for (const n of Array.from(r.removedNodes)) {
          if (!(n instanceof HTMLLinkElement) || n.isConnected || !this.originals.has(n)) continue;
          this.restoreLink(n); // the site may insert it again later
          dirty = true;
        }
      }
    }
    // A site-provided icon now exists; drop the one we created.
    if (this.created && this.links().length > 1) this.removeCreated();
    return dirty;
  }
}

function readAttrs(link: HTMLLinkElement): Attrs {
  return { href: link.getAttribute('href'), type: link.getAttribute('type'), sizes: link.getAttribute('sizes') };
}

function writeAttrs(link: HTMLLinkElement, attrs: Attrs): void {
  for (const name of MANAGED) {
    const value = attrs[name];
    if (link.getAttribute(name) === value) continue;
    if (value === null) link.removeAttribute(name);
    else link.setAttribute(name, value);
  }
}

/**
 * Canvas renderer used in the browser: draws the original icon and a dot in
 * the corner. If the original cannot be loaded or the canvas is tainted, a
 * dot-only icon is returned so the state is still visible.
 */
export function createCanvasBadgeRenderer(doc: Document): BadgeRenderer {
  return async (originalHref, color) => {
    const size = BADGE_SIZE;
    const canvas = doc.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dotOnlySvg(color);
    try {
      const img = await loadImage(doc, originalHref);
      ctx.drawImage(img, 0, 0, size, size);
    } catch {
      // fall through: draw the dot on an empty canvas
    }
    const r = DOT_RADIUS;
    ctx.beginPath();
    ctx.arc(size - r - 1, size - r - 1, r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size - r - 1, size - r - 1, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return dotOnlySvg(color); // tainted canvas (cross-origin icon without CORS)
    }
  };
}

function loadImage(doc: Document, src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('no source'));
      return;
    }
    const img = doc.createElement('img');
    const timer = setTimeout(() => reject(new Error('timeout')), 3000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error('load error'));
    };
    if (new URL(src, doc.baseURI).origin !== doc.location.origin) img.crossOrigin = 'anonymous';
    img.src = src;
  });
}

export function dotOnlySvg(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="${color}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
