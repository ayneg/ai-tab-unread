// Live E2E §0 helper. Paste into the DevTools console of the AI tab, then send
// a prompt. Prints a line whenever the candidate UI markers change.
//   copy(aiTabUnreadReport())  copy everything recorded so far
//   aiTabUnreadStop()          stop recording
// Records only counts, attribute names, masked paths/test ids, query parameter
// names, known state words, "animate-*" class names, and the matched stop keyword plus label length. No page text,
// titles or full labels; nothing is stored or sent.
(() => {
  // English and Japanese UI labels.
  const STOP = /\b(?:stop|interrupt|cancel)\b|停止|中断|中止|キャンセル/i;
  const COMPOSER = '[contenteditable="true"], textarea';
  const count = (s) => document.querySelectorAll(s).length;
  const label = (b) => b.getAttribute('aria-label') ?? '';
  // Long or digit-bearing parts of a test id may be ids: mask them.
  const mask = (v) => v.split(/[-_:/\s]/).map((p) => (/^[a-z]{1,20}$/i.test(p) ? p : '*')).join('-');

  const describe = (b) => {
    const text = label(b);
    const stop = STOP.exec(text)?.[0];
    return [
      stop ? `stop:${stop}` : text ? 'labelled' : 'no-label',
      `len${text.length}`,
      b.disabled || b.getAttribute('aria-disabled') === 'true' ? 'disabled' : 'enabled',
      b.dataset.testid ? `testid=${mask(b.dataset.testid)}` : '',
      b.type === 'submit' ? 'submit' : '',
      [...new Set([...b.querySelectorAll('svg *')].map((n) => n.tagName.toLowerCase()))].join('+'),
    ]
      .filter(Boolean)
      .join(' ');
  };
  // Buttons around the composer: where a stop/send toggle normally lives.
  const composerButtons = () => {
    let box = [...document.querySelectorAll(COMPOSER)].at(-1);
    while (box && box !== document.body && box.querySelectorAll('button').length < 2) box = box.parentElement;
    return box && box !== document.body ? [...box.querySelectorAll('button')].slice(0, 12).map(describe) : [];
  };
  const animations = () => {
    const names = new Set();
    for (const el of document.querySelectorAll('[class*="animate-"]')) {
      for (const c of el.classList) if (/^animate-[a-z-]{1,24}$/.test(c)) names.add(c);
    }
    return [...names].sort();
  };

  // data-state / data-status values, unless they are not a known state word.
  const WORDS = /^(?:active|busy|canceled|cancelled|checked|closed|complete|completed|creating|done|error|expired|failed|finished|idle|inactive|loading|off|on|open|paused|pending|queued|running|starting|stopped|streaming|unchecked|waiting|working)$/i;
  const states = () => {
    const tally = {};
    for (const name of ['data-state', 'data-status', 'data-loading']) {
      for (const el of document.querySelectorAll(`[${name}]`)) {
        const value = el.getAttribute(name);
        const key = `${name}=${WORDS.test(value) || value === 'true' || value === 'false' ? value.toLowerCase() : '*'}`;
        tally[key] = (tally[key] ?? 0) + 1;
      }
    }
    return Object.fromEntries(Object.entries(tally).sort());
  };

  const snapshot = () => ({
    host: location.hostname,
    path: location.pathname
      .split('/')
      .map((p, i) => (i < 2 || p === '' ? p : '<id>'))
      .join('/'),
    query: [...new URLSearchParams(location.search).keys()].map(mask),
    lang: document.documentElement.lang,
    stopButtons: [...document.querySelectorAll('button[aria-label]')].filter((b) => STOP.test(label(b))).map(describe),
    composerButtons: composerButtons(),
    streamingTrue: count('[data-is-streaming="true"]'),
    streamingFalse: count('[data-is-streaming="false"]'),
    ariaBusy: count('[aria-busy="true"]'),
    states: states(),
    statusRoles: count('[role="status"]'),
    progressRoles: count('[role="progressbar"]'),
    stopTestIds: count('[data-testid*="stop" i]'),
    animations: animations(),
    composer: count(COMPOSER),
    iframes: count('iframe'),
    iconLinks: count('link[rel~="icon" i]'),
  });
  const t0 = performance.now();
  const lines = [];
  let last = '';
  let timer;
  const read = () => {
    timer = undefined;
    const line = JSON.stringify(snapshot());
    if (line === last) return;
    last = line;
    lines.push(`[discover +${((performance.now() - t0) / 1000).toFixed(1)}s] ${line}`);
    if (lines.length > 400) lines.splice(200, 1); // keep the start and the end
    console.log(lines.at(-1));
  };
  const mo = new MutationObserver(() => {
    timer ??= setTimeout(read, 100);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  globalThis.aiTabUnreadReport = () => lines.join('\n');
  globalThis.aiTabUnreadStop = () => {
    mo.disconnect();
    clearTimeout(timer);
  };
  read();
})();
