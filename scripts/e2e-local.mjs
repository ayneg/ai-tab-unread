// Runs the BUILT extension (dist/) in a real Chrome/Chromium with real tab
// switching. The target URLs are answered by an artificial page through CDP
// interception, so no request reaches claude.ai or cursor.com and no account is
// used. This verifies the extension plumbing, NOT the live-site selectors.
//
//   npm run build && npm run e2e:local [-- consent claude-chat claude-code cursor-agents cursor-projects waiting code-projects persistence unread-list notifications notification-timing chatgpt]
//   npm run build:dev && npm run e2e:dev [-- ... render]
//   CHROME_PATH=/path/to/chrome  browser binary (required unless a default exists)
//   HEADFUL=1                    show the window
//   PAUSE_MS=5000                hold while a badge is displayed (for screenshots)
//   E2E_NO_SANDBOX=1             only for containers running as root
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const chrome = [
  process.env.CHROME_PATH,
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!chrome) throw new Error('No Chrome found; set CHROME_PATH');
const dev = process.argv.includes('--dev');
const dist = resolve(dev ? 'dist-dev' : 'dist');
if (!existsSync(join(dist, 'manifest.json'))) throw new Error(`${dist} missing; build first`);

// Artificial page. Tokens arrive every 50 ms, i.e. faster than the debounce.
const PAGE = `<!DOCTYPE html><title>fixture</title><!--ICONS-->
<main><div id="out"></div><div contenteditable="true"></div><span id="pill"></span><span id="ctl"></span></main>
<script>
// Claude Code Web as recorded live on 2026-12-24: a stop-like button is always
// there, aria-busy spans the whole run, data-is-streaming comes and goes.
const code = location.pathname.startsWith('/code');
if (code) document.querySelector('main').insertAdjacentHTML('beforeend', '<button aria-label="Stop">x</button><p id="busy" aria-busy="false"></p>');
// As seen live on 2027-01-01/02: the title never names the session; a heading and
// the sidebar's current row do. row null = no row at all.
function named(heading, row = heading, path = location.pathname) {
  document.querySelector('[data-title-lead]').innerHTML = heading === null ? '' : '<h2 aria-label="' + heading + '">' + heading + '</h2>';
  document.querySelector('nav').innerHTML = '<a data-row-main-button href="/code/other"><div>another session</div></a>' +
    (row === null ? '' : '<a data-row-main-button aria-current="page" href="' + path + '"><div>' + row + '</div><div>Running</div></a>');
}
if (code) { document.title = 'Claude Code'; document.querySelector('main').insertAdjacentHTML('beforebegin', '<nav></nav><header data-title-lead></header>'); named('fixture'); }
function runCode(ms) {
  busy.setAttribute('aria-busy', 'true');
  let n = 0;
  const t = setInterval(() => {
    out.dataset.isStreaming = String(Math.floor(n++ / 12) % 2 === 0);
    out.appendChild(document.createElement('i'));
  }, 50);
  return new Promise((done) => setTimeout(() => {
    clearInterval(t); out.dataset.isStreaming = 'false'; busy.setAttribute('aria-busy', 'false'); done();
  }, ms));
}
// As recorded live on 2026-12-31: a card with this attribute is there while the
// run waits for the user; the page stays busy.
function ask(on) {
  busy.setAttribute('aria-busy', 'true');
  pill.innerHTML = on ? '<div role="group" data-approval-card-root><button>Deny</button><button>Allow once</button></div>' : '';
}
function endCode() { pill.innerHTML = ''; busy.setAttribute('aria-busy', 'false'); }
// Projects as recorded live on 2027-01-02: the title names them, no heading does;
// an empty, unrendered place for a prompt is always there; a question is another
// card, and the page is not busy while it is open.
// The sidebar has the project a second time in a folded part, where the character
// of an icon follows the name on the same line.
function project(name) {
  document.title = name + ' - Claude Code'; named(null, name);
  document.querySelector('nav').insertAdjacentHTML('afterbegin', '<div style="display:none"><a data-row-main-button aria-current="page" href="' + location.pathname + '"><div>' + name + '</div><div>\\ue0b7</div></a></div>');
}
if (code && location.pathname.startsWith('/code/project/')) {
  project('Project ' + location.pathname.split('/')[3]);
  document.querySelector('main').insertAdjacentHTML('beforeend', '<div style="display:none"><div data-approval-card-root></div></div>');
}
function decide(open) {
  busy.setAttribute('aria-busy', String(!open));
  pill.innerHTML = open ? '<div data-testid="decision-card" data-open-decision="x"><button>A</button></div>' : '<div data-testid="decision-card" data-state="x"></div>';
}
// Cursor Web Agents as recorded live on 2026-12-24 (Japanese UI): something is
// aria-busy even when idle; a short stop button exists only during a run.
const cursor = location.hostname === 'cursor.com';
if (cursor) document.querySelector('main').insertAdjacentHTML('beforeend', '<p aria-busy="true"></p>');
// Cursor Projects as seen live on 2026-12-26 while only a child agent worked: a
// pill with running dots, no stop button. Other projects have dots of their own.
const dots = '<i data-component="running-dots"></i>';
if (location.pathname.startsWith('/projects')) document.querySelector('main').insertAdjacentHTML('beforebegin', '<nav><a data-sidebar-row-trigger href="/projects/other">' + dots + '</a></nav>');
function agents(children, parent = '') {
  pill.innerHTML = children ? '<button data-component="agents-pill" aria-label="' + children + '">' + dots + '</button>' : '';
  ctl.innerHTML = parent ? '<button aria-label="' + parent + '">x</button>' : '';
}
// ChatGPT as recorded live on 2026-12-29: the last turn is in_progress, then
// complete; the sidebar is always busy.
const gpt = location.hostname === 'chatgpt.com';
if (gpt) document.querySelector('main').insertAdjacentHTML('beforebegin', '<nav><i aria-busy="true"></i></nav>');
if (gpt) pill.innerHTML = '<p data-talvt-turn-state="complete"></p>';
function run(ms) {
  if (gpt) {
    const turn = pill.appendChild(document.createElement('p'));
    turn.dataset.talvtTurnState = 'in_progress';
    const t = setInterval(() => out.appendChild(document.createElement('i')), 50);
    return new Promise((done) => setTimeout(() => { clearInterval(t); turn.dataset.talvtTurnState = 'complete'; done(); }, ms));
  }
  if (code) return runCode(ms);
  ctl.innerHTML = '<button aria-label="' + (cursor ? '実行を停止' : 'Stop response') + '">x</button>';
  const t = setInterval(() => out.appendChild(document.createElement('i')), 50);
  return new Promise((done) => setTimeout(() => { clearInterval(t); ctl.innerHTML = ''; done(); }, ms));
}
const iconHtml = () => [...document.querySelectorAll('link[rel~=icon]')].map((l) => l.outerHTML).join('');
const initialIcons = iconHtml();
async function shown() {
  if (iconHtml() === initialIcons) return 'none';
  const img = new Image();
  // Not decode(): it never settles in a tab that has not been painted yet.
  await new Promise((ok, fail) => {
    img.onload = ok;
    img.onerror = () => fail(new Error('icon does not load'));
    img.src = document.querySelector('link[rel~=icon]').href;
  });
  const c = document.createElement('canvas').getContext('2d');
  c.drawImage(img, 0, 0);
  const [r, g] = c.getImageData(24, 24, 1, 1).data;
  return r > 200 && g > 150 ? 'waiting' : r > 200 && g < 100 ? 'unread' : g > 140 && r < 100 ? 'working' : 'other ' + [r, g];
}
// ?loading=MS: the page looks busy while it loads, like a real run.
const loading = Number(new URLSearchParams(location.search).get('loading'));
if (loading) run(loading);
</script>`;
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#2b5cff"/></svg>';
const ICONS = {
  default: '<link rel="icon" href="/icon.svg?v=1">',
  svg: '<link rel="icon" type="image/svg+xml" sizes="any" href="/icon.svg?v=1">',
  multi: '<link rel="icon" type="image/svg+xml" sizes="any" href="/icon.svg"><link rel="icon" type="image/png" sizes="48x48" href="/icon.svg?p">',
  none: '',
};

const SERVICES = {
  'claude-chat': 'https://claude.ai/chat/fixture',
  'claude-code': 'https://claude.ai/code/fixture',
  'cursor-agents': 'https://cursor.com/agents/fixture',
};
const PROJECT = 'https://cursor.com/projects/fixture';
// `render` needs the dev hook.
const all = ['consent', ...Object.keys(SERVICES), 'cursor-projects', 'waiting', 'code-projects', 'persistence', 'unread-list', 'notifications', 'notification-timing', 'chatgpt', ...(dev ? ['render'] : [])];
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const selected = all.filter((name) => only.length === 0 || only.includes(name));
if (selected.length === 0) throw new Error(`Unknown part; use: ${all.join(', ')}`);
/** The page must look idle this long before a run counts at once. */
const SETTLE_MS = 2500;

const profile = mkdtempSync(join(tmpdir(), 'ai-tab-unread-e2e-'));
const args = [
  '--remote-debugging-pipe',
  '--enable-unsafe-extension-debugging',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  // Dead proxy: even speculative preconnects must not leave this machine.
  '--proxy-server=127.0.0.1:9',
  '--window-size=1000,400',
];
if (!process.env.HEADFUL) args.push('--headless=new');
if (process.env.E2E_NO_SANDBOX) args.push('--no-sandbox');
let proc;
let exited;

/** Dev-hook reports, and every request the pages or the extension made. */
const reports = [];
const requested = new Set();
/** Finished page loads per tab. */
const loads = new Map();
/** Where the content script runs, per tab. */
const worlds = new Map();
let nextId = 0;
const pending = new Map();
let buf = '';
function launch() {
  buf = '';
  proc = spawn(chrome, [...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  exited = new Promise((r) => proc.once('exit', r));
  proc.stdio[4].setEncoding('utf8').on('data', (chunk) => {
    buf += chunk;
    for (let i; (i = buf.indexOf('\0')) >= 0; buf = buf.slice(i + 1)) onMessage(JSON.parse(buf.slice(0, i)));
  });
}
/** Closes cleanly, so that the profile is complete on disk. */
async function quit() {
  await Promise.race([send('Browser.close').then(() => exited, () => undefined), sleep(5000)]);
  proc.kill();
  await exited;
}
launch();
function send(method, params = {}, sessionId) {
  const id = ++nextId;
  proc.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  return new Promise((ok, fail) => pending.set(id, { ok, fail, method }));
}
function onMessage(m) {
  if (m.id) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) p?.fail(new Error(`${p.method}: ${m.error.message}`));
    else p?.ok(m.result);
  } else if (m.method === 'Runtime.executionContextCreated') {
    const { origin, uniqueId, auxData } = m.params.context;
    if (auxData?.type === 'isolated' && origin.startsWith('chrome-extension:')) worlds.set(m.sessionId, uniqueId);
  } else if (m.method === 'Fetch.requestPaused') {
    const { pathname, searchParams } = new URL(m.params.request.url);
    requested.add(`${m.params.request.method} ${pathname}`);
    const svg = pathname === '/icon.svg' || pathname === '/favicon.ico';
    const headers = [{ name: 'content-type', value: svg ? 'image/svg+xml' : 'text/html; charset=utf-8' }];
    if (searchParams.get('csp')) headers.push({ name: 'content-security-policy', value: "img-src 'self'" });
    void send(
      'Fetch.fulfillRequest',
      {
        requestId: m.params.requestId,
        responseCode: 200,
        responseHeaders: headers,
        body: Buffer.from(
          svg ? ICON : PAGE.replace('<!--ICONS-->', ICONS[searchParams.get('icon')] ?? ICONS.default),
        ).toString('base64'),
      },
      m.sessionId,
    ).catch(() => undefined);
  } else if (m.method === 'Page.loadEventFired') {
    loads.set(m.sessionId, (loads.get(m.sessionId) ?? 0) + 1);
  } else if (m.method === 'Runtime.consoleAPICalled') {
    const text = String(m.params.args[0]?.value ?? '');
    if (text.startsWith('[ai-tab-unread] {')) reports.push(JSON.parse(text.slice(16)));
  }
}

/** `front`: tab to put in front before the page loads, so that the new one is never viewed. */
async function openTab(url, newWindow = false, front = undefined) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  if (url) {
    await send('Runtime.enable', {}, sessionId);
    await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, sessionId);
    await send('Page.enable', {}, sessionId);
    await front?.activate();
    await send('Page.navigate', { url }, sessionId);
    await sleep(700);
  }
  return {
    js,
    navigate: (to) => send('Page.navigate', { url: to }, sessionId),
    activate: () => send('Target.activateTarget', { targetId }),
    close: () => send('Target.closeTarget', { targetId }),
    observed: () => js('document.visibilityState === "visible" && document.hasFocus()'),
    // A script evaluated before the new page is there may never answer.
    reload: async () => {
      const n = loads.get(sessionId) ?? 0;
      await send('Page.reload', {}, sessionId);
      if ((await until(() => (loads.get(sessionId) ?? 0) > n, 10_000)) === undefined) throw new Error('reload did not finish');
    },
    shown: () => js('shown()'),
    /** Evaluates where the content script runs, with its access to the extension. */
    inExtension: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, uniqueContextId: worlds.get(sessionId) }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    },
    dev: async (command) => {
      const n = reports.length;
      await js(`new Image().src = 'data:,'; void document.dispatchEvent(new CustomEvent('ai-tab-unread-dev', { detail: '${command}' }))`);
      if ((await until(() => reports.length > n, 3000)) === undefined) throw new Error('dev hook did not answer');
      return reports.at(-1);
    },
  };
}
async function until(fn, ms) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    if (await fn()) return Math.round(performance.now() - t0);
    await sleep(50);
  }
  return undefined;
}

const hold = () => sleep(Number(process.env.PAUSE_MS ?? 0));

/** Id of the extension under test. */
let id;
const load = async (path = dist) => ({ id } = await send('Extensions.loadUnpacked', { path }));

let failed = 0;
function check(name, ok, note = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`);
}

async function scenarios(service, url) {
  const is = (tab, name, ms) => until(async () => (await tab.shown()) === name, ms);
  let tab = await openTab(url);
  await tab.activate();
  check(`${service}: precondition, opened tab is observed`, (await until(tab.observed, 3000)) !== undefined);
  await sleep(SETTLE_MS);

  void tab.js('run(3000)');
  check(`${service}: foreground run -> working (green)`, (await is(tab, 'working', 2500)) !== undefined);
  await sleep(3500);
  check(`${service}: completion while watching -> original icon`, (await tab.shown()) === 'none');

  await tab.js('void run(2500)');
  const other = await openTab();
  await other.activate();
  check(`${service}: precondition, tab is hidden`, (await tab.js('document.visibilityState')) === 'hidden');
  const seen = [];
  const ms = await until(async () => {
    const now = await tab.shown();
    if (seen.at(-1) !== now) seen.push(now);
    return now === 'unread';
  }, 30_000); // Chrome slows hidden tabs down, more so on a busy computer
  check(`${service}: completion in background -> unread (red)`, ms !== undefined, `${ms} ms after switching; run was 2500 ms`);
  check(`${service}: no red before the end, green while working`, seen.slice(-2).join() === 'working,unread', seen.join(' > '));
  await hold();
  await tab.js('void run(2500)');
  await sleep(1500);
  check(`${service}: follow-up run keeps unread`, (await tab.shown()) === 'unread');
  await tab.activate();
  check(`${service}: viewing during that run -> working`, (await is(tab, 'working', 2500)) !== undefined);
  check(`${service}: watched end -> all icon attributes restored`, (await is(tab, 'none', 5000)) !== undefined);

  await tab.js('run(1500)');
  await other.activate();
  await sleep(2500);
  check(`${service}: watched finish, left at once -> no unread`, (await tab.shown()) === 'none');

  // SPA: another conversation in the same tab must not inherit the mark.
  await tab.js('void run(1500)');
  check(`${service}: unread again`, (await is(tab, 'unread', 10_000)) !== undefined);
  await tab.js(`history.pushState(null, '', location.pathname + 'B'); void out.appendChild(document.createElement('i'))`);
  check(`${service}: SPA switch drops the old mark`, (await is(tab, 'none', 4000)) !== undefined);

  await sleep(SETTLE_MS + 1000);
  await tab.js('void run(1500)');
  await is(tab, 'unread', 10_000);
  await tab.reload();
  await sleep(1000);
  check(`${service}: reload of an unread tab in the background -> still red`, (await is(tab, 'unread', 4000)) !== undefined);
  await tab.close();

  tab = await openTab(`${url}Loading?loading=1500`);
  await other.activate();
  const loading = new Set();
  await until(async () => void loading.add(await tab.shown()), 4000);
  check(`${service}: page busy while loading in background -> never marked`, [...loading].join() === 'none', [...loading].join());

  await tab.activate();
  await until(tab.observed, 3000);
  await sleep(SETTLE_MS); // it was loading a moment ago, and a hidden tab notices late
  await tab.js('void run(2500)');
  const win2 = await openTab('', true);
  await win2.activate();
  if ((await tab.js('document.visibilityState')) === 'visible' && !(await tab.observed())) {
    check(`${service}: other window focused -> unread`, (await is(tab, 'unread', 10_000)) !== undefined);
  } else {
    console.log(`SKIP  ${service}: other window focused  (this environment does not move window focus)`);
  }
  await win2.close();
  await other.close();
  await tab.close();
}

/** Parent and child agents of one Cursor Project. */
async function projects() {
  const tab = await openTab(PROJECT);
  const is = (name, ms) => until(async () => (await tab.shown()) === name, ms);
  /** Everything shown during `ms`. */
  const during = async (ms) => {
    const seen = new Set();
    await until(async () => void seen.add(await tab.shown()), ms);
    return [...seen].join();
  };
  await tab.activate();
  await until(tab.observed, 3000);
  check("cursor-projects: another project's dots -> no dot", (await during(SETTLE_MS)) === 'none');
  await tab.js('agents(2)');
  check('cursor-projects: only children working -> green', (await is('working', 2500)) !== undefined);
  const other = await openTab();
  await other.activate();
  await tab.js('agents(1)');
  check('cursor-projects: one of two children done -> stays green', (await during(7000)) === 'working');
  await tab.js('agents(0)');
  await sleep(2000);
  await tab.js(`agents(0, 'Stop')`);
  check('cursor-projects: 2 s gap, then the parent works -> stays green', (await during(7000)) === 'working');
  await tab.js('agents(0)');
  check('cursor-projects: not red at once', (await during(3000)) === 'working');
  check('cursor-projects: everyone stopped -> red', (await is('unread', 8000)) !== undefined);
  await tab.js('agents(1)');
  check('cursor-projects: a child starts again -> stays red', (await during(2500)) === 'unread');
  await tab.activate();
  check('cursor-projects: viewed during that run -> green', (await is('working', 2500)) !== undefined);
  await tab.js(`history.pushState(null, '', '/projects/fixture/worker'); void out.appendChild(document.createElement('i'))`);
  check("cursor-projects: SPA to a worker's page -> stays green", (await during(2500)) === 'working');
  await tab.js(`history.pushState(null, '', '/projects/second'); agents(0)`);
  check('cursor-projects: SPA to an idle project -> original icon', (await is('none', 2500)) !== undefined);
  await other.activate();
  check('cursor-projects: no late red from the first project', (await during(7000)) === 'none');
  await tab.js(`history.pushState(null, '', '/agents/fixture'); agents(1)`);
  check('cursor-projects: SPA to an agent page -> the pill does not count there', (await during(3000)) === 'none');
  await other.close();
  await tab.close();
}

/** Claude Code waits for a permission or an answer. */
async function waiting() {
  const at = (path) => `https://claude.ai/code/${path}`;
  const is = (tab, name, ms = 5000) => until(async () => (await tab.shown()) === name, ms);
  const front = await openTab();
  const [tab, same, other] = [await openTab(at('wait'), false, front), await openTab(at('wait'), false, front), await openTab(at('calm'), false, front)];
  await sleep(SETTLE_MS);
  await tab.js(`busy.setAttribute('aria-busy', 'true')`);
  check('waiting: precondition, working in the background -> green', (await is(tab, 'working')) !== undefined);
  await tab.js('ask(true)');
  check('waiting: prompt in the background -> yellow', (await is(tab, 'waiting')) !== undefined);
  await sleep(3000);
  check('waiting: stays yellow, other tabs unaffected', (await tab.shown()) === 'waiting' && (await same.shown()) === 'none' && (await other.shown()) === 'none');
  await tab.activate();
  await until(tab.observed, 3000);
  await sleep(1500);
  check('waiting: viewing the tab -> still yellow', (await tab.shown()) === 'waiting');
  await front.activate();
  await tab.js('ask(false)');
  check('waiting: answered -> green', (await is(tab, 'working')) !== undefined);
  await tab.js('endCode()');
  check('waiting: end in the background -> red', (await is(tab, 'unread')) !== undefined);
  await tab.js('ask(true)');
  check('waiting: next run waits while still red -> yellow', (await is(tab, 'waiting')) !== undefined);
  await tab.js('ask(false)');
  check('waiting: answered, not viewed -> red again', (await is(tab, 'unread')) !== undefined);
  await tab.js('endCode()');

  await other.js('ask(true)');
  await is(other, 'waiting');
  await other.js(`history.pushState(null, '', '/code/next'); void out.appendChild(document.createElement('i'))`);
  await other.js('endCode()');
  await sleep(2500);
  check('waiting: SPA switch away from a prompt -> no dot, no red', (await other.shown()) === 'none');
  await other.js(`void main.insertAdjacentHTML('beforeend', '<button aria-label="Allow once">Allow once</button><div role="dialog"></div>')`.replace('main.', "document.querySelector('main')."));
  await sleep(1500);
  check('waiting: ordinary buttons and dialogs -> no dot', (await other.shown()) === 'none');
  for (const t of [tab, same, other, front]) await t.close();
}

/** Claude Code's projects: each is a conversation of its own, its threads are not. */
async function codeProjects() {
  const at = (path) => `https://claude.ai/code/project/${path}`;
  const is = (tab, name, ms = 5000) => until(async () => (await tab.shown()) === name, ms);
  const front = await openTab();
  const page = await consentPage(id);
  const rows = () => page.js(`JSON.stringify([...document.querySelectorAll('#unreadList button')].map((b) => b.innerText.split('\\n')))`);
  const lists = async (expected) => {
    await page.js('location.reload()');
    await sleep(700);
    return (await until(async () => (await rows()) === JSON.stringify(expected), 4000)) !== undefined;
  };
  const [a, b] = [await openTab(at('a'), false, front), await openTab(at('b'), false, front)];
  await sleep(SETTLE_MS);
  check('code-projects: an empty place for a prompt -> no dot', (await a.shown()) === 'none' && (await b.shown()) === 'none');
  await b.activate();
  await until(b.observed, 3000);
  await a.js('run(1500)');
  check('code-projects: end in the background while another project is viewed -> red', (await is(a, 'unread')) !== undefined);
  await front.activate();
  await b.activate();
  await until(b.observed, 3000);
  await sleep(1500);
  check('code-projects: viewing another project -> still red', (await a.shown()) === 'unread' && (await b.shown()) === 'none');
  await front.activate();
  check('code-projects: listed by the project\'s name', await lists([['Project a', 'Claude']]), await rows());
  await a.js(`history.pushState(null, '', '/code/project/a?thread=t1'); void out.appendChild(document.createElement('i'))`);
  await sleep(1500);
  check('code-projects: opening a thread -> the same conversation', (await a.shown()) === 'unread' && (await lists([['Project a', 'Claude']])), await rows());

  await b.js('decide(false)');
  await is(b, 'working');
  await b.js('decide(true)');
  check('code-projects: open question in the background -> yellow', (await is(b, 'waiting')) !== undefined);
  await b.js('decide(false)');
  check('code-projects: answered -> green', (await is(b, 'working')) !== undefined);
  await b.js('endCode()');
  check('code-projects: end in the background -> red', (await is(b, 'unread')) !== undefined);
  await b.js(`history.pushState(null, '', '/code/project/c'); void out.appendChild(document.createElement('i'))`);
  check('code-projects: moving to another project -> no dot', (await is(b, 'none')) !== undefined);
  await sleep(1000);
  await b.js(`history.pushState(null, '', '/code/projects/browse'); void (document.title = 'Claude Code'); void out.appendChild(document.createElement('i'))`);
  await sleep(1000);
  check('code-projects: the list of projects -> no dot, the others keep theirs', (await b.shown()) === 'none' && (await a.shown()) === 'unread' && (await page.badge()) === '2', await page.badge());
  await page.js('unreadClear.click()');
  for (const t of [a, b, page, front]) await t.close();
}

/** The extension's own page, operated through its buttons. */
async function consentPage(id) {
  const tab = await openTab();
  await tab.navigate(`chrome-extension://${id}/consent.html`);
  const visible = () => tab.js(`[...document.querySelectorAll('#choice button')].filter((b) => !b.hidden).map((b) => b.id).join()`);
  if ((await until(visible, 3000)) === undefined) throw new Error('consent page did not load');
  return {
    visible,
    js: tab.js,
    activate: tab.activate,
    close: tab.close,
    /** Withdraws and leaves the page in the same moment, like a popup that closes. */
    withdrawAndLeave: () => tab.js(`document.getElementById('withdraw').click(); location.href = 'about:blank'`),
    /** Withdraws and agrees again as fast as Chrome can. */
    flip: () => tab.js(`Promise.all([chrome.storage.local.set({ consent: false }), chrome.storage.local.set({ consent: 4 })]).then(() => undefined)`),
    badge: () => tab.js('chrome.action.getBadgeText({})'),
    stored: () => tab.js('chrome.storage.local.get().then(JSON.stringify)'),
    entries: async () => Object.entries(JSON.parse(await tab.js('chrome.storage.local.get().then(JSON.stringify)'))).filter(([k]) => k !== 'consent'),
    put: (items) => tab.js(`chrome.storage.local.set(${JSON.stringify(items)})`),
    remove: (key) => tab.js(`chrome.storage.local.remove('${key}')`),
    old: (value) => tab.js(`chrome.storage.local.set({ consent: ${value} })`).then(() => sleep(200)),
    choose: async (button) => {
      await tab.js(`document.getElementById('${button}').click()`);
      await sleep(200);
    },
  };
}

async function consent(id) {
  const url = SERVICES['claude-code'];
  const opened = async () => (await send('Target.getTargets')).targetInfos.some((t) => t.url === `chrome-extension://${id}/consent.html`);
  check('consent: page opens after installation', (await until(opened, 5000)) !== undefined);
  const page = await consentPage(id);
  check('consent: both choices offered, nothing stored', (await page.visible()) === 'agree,decline' && (await page.stored()) === '{}');

  check('consent: undecided -> "!" on the toolbar icon', (await until(async () => (await page.badge()) === '!', 2000)) !== undefined);

  const tab = await openTab(url);
  const seen = async (ms) => {
    const states = new Set();
    await until(async () => void states.add(await tab.shown()), ms);
    return [...states].join();
  };
  await sleep(SETTLE_MS);
  await tab.js('void run(2000)');
  check('consent: undecided -> a run changes nothing', (await seen(4000)) === 'none');
  await page.choose('decline');
  await tab.js('void run(2000)');
  check('consent: declined -> no "!"', (await page.badge()) === '');
  check('consent: declined -> a run changes nothing', (await seen(4000)) === 'none' && (await page.stored()) === '{"consent":false}');

  const becomes = (name, ms) => until(async () => (await tab.shown()) === name, ms);
  await page.choose('agree');
  await sleep(SETTLE_MS);
  await tab.js('void run(6000)');
  check('consent: agreed -> works in the open tab', (await becomes('working', 3000)) !== undefined && (await page.stored()) === '{"consent":4}');
  const color = await tab.js(`(async () => { const i = new Image(); i.src = document.querySelector('link[rel~=icon]').href; await new Promise((r) => (i.onload = r)); const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }).getContext('2d'); c.drawImage(i, 0, 0); return [[12, 21], [29, 21], [21, 12], [21, 29]].map(([x, y]) => c.getImageData(x, y, 1, 1).data.join()).join(' '); })()`);
  check('consent: the dot is about two thirds of the icon', new Set(color.split(' ')).size === 1 && color.startsWith('48,164,108'), color);
  await page.choose('withdraw');
  check('consent: withdrawn during a run -> original icon', (await becomes('none', 1000)) !== undefined);
  check('consent: withdrawn -> the end of the run is not marked', (await seen(6000)) === 'none');
  await page.choose('agree');
  await sleep(SETTLE_MS);
  const other = await openTab(); // hides the tab; also keeps the browser open below
  await other.activate();
  await tab.js('void run(1500)');
  check('consent: agreed again -> unread', (await becomes('unread', 8000)) !== undefined);
  const leaving = await consentPage(id);
  await page.put({ chatgpt: 1 });
  const before = (await page.entries()).length;
  await leaving.withdrawAndLeave();
  check('consent: withdrawn, page closed at once -> everything deleted', before === 2 && (await until(async () => (await page.stored()) === '{"consent":false}', 2000)) !== undefined, await page.stored());
  await page.choose('agree');
  await sleep(SETTLE_MS);
  await tab.js('void run(1500)');
  await becomes('unread', 8000);
  await page.choose('withdraw');
  check('consent: withdrawn while unread -> original icon', (await becomes('none', 1000)) !== undefined);

  // Withdrawn and given again at once, without a pause for the clean-up.
  await page.choose('agree');
  await sleep(SETTLE_MS);
  await tab.js('void run(1500)');
  await becomes('unread', 8000);
  const marked = (await page.entries()).length;
  await page.flip();
  await sleep(1500);
  check('consent: withdrawn and given again at once -> old mark deleted, on again', marked === 1 && (await page.stored()) === '{"consent":4}' && (await tab.shown()) === 'none', `${marked} ${await page.stored()}`);
  await page.choose('withdraw');

  await page.choose('agree');
  await sleep(SETTLE_MS);
  await tab.js('void run(5000)');
  await becomes('working', 3000);
  // Agreement to an older text: 1.0.2 and 1.0.3, then those before 1.3.0.
  await page.old(true);
  const first = (await becomes('none', 1000)) !== undefined && (await page.visible()) === 'agree,decline';
  await page.old(2);
  check('consent: agreement to an older text -> off, asked again', first && (await page.visible()) === 'agree,decline' && (await until(async () => (await page.badge()) === '!', 1000)) !== undefined);
  await page.choose('agree');
  await sleep(SETTLE_MS);
  await tab.js('void run(5000)');
  await becomes('working', 3000);
  await send('Extensions.uninstall', { id });
  check('consent: extension removed -> open tab stops too', (await becomes('none', 3000)) !== undefined);
  await tab.close();
}

/** Red dots across reloads, updates and a real browser restart. */
async function persistence() {
  const at = (path) => `https://claude.ai/code/${path}`;
  const is = (tab, name, ms = 4000) => until(async () => (await tab.shown()) === name, ms);
  const stays = async (tab, name, ms = 2500) => {
    const seen = new Set();
    await until(async () => void seen.add(await tab.shown()), ms);
    return [...seen].join() === name;
  };
  let front = await openTab();
  let page = await consentPage(id);
  const open = (path) => openTab(at(path), false, front);
  let [a, b, c] = [await open('a'), await open('b'), await open('c')];
  await sleep(SETTLE_MS);
  await Promise.all([a, b].map((t) => t.js('run(1500)')));
  check('persistence: two background completions -> red', (await is(a, 'unread')) !== undefined && (await is(b, 'unread')) !== undefined);
  const entries = await page.entries();
  check('persistence: stored are two hashes with times, nothing else', entries.length === 2 && entries.every(([k, v]) => /^unread:[0-9a-f]{32}$/.test(k) && typeof v === 'number'));
  const twin = await open('b');
  check('persistence: the same conversation in a new background tab -> red', (await is(twin, 'unread')) !== undefined);
  await twin.activate();
  check('persistence: viewed there -> gone in both tabs', (await is(twin, 'none')) !== undefined && (await is(b, 'none')) !== undefined);
  check('persistence: the other conversation stays red', (await a.shown()) === 'unread' && (await page.entries()).length === 1);
  await front.activate();
  await c.js('void run(30000)');
  check('persistence: precondition, third tab is green', (await is(c, 'working')) !== undefined);

  // An update, or a reload of the extension: old scripts stop, tabs are reloaded.
  await load();
  await sleep(500);
  await a.js(`void out.appendChild(document.createElement('i'))`);
  check('persistence: extension reloaded -> old script leaves the icon alone, entry kept', (await is(a, 'none')) !== undefined);
  await a.reload();
  await sleep(700);
  check('persistence: tab reloaded after that -> red again', (await is(a, 'unread')) !== undefined);

  await quit();
  launch();
  await load();
  front = await openTab();
  page = await consentPage(id);
  check('persistence: browser restarted -> consent and entry kept', (await page.visible()) === 'withdraw' && (await page.entries()).length === 1);
  [a, b, c] = [await open('a'), await open('b'), await open('c')];
  check('persistence: restarted -> unread conversation is red', (await is(a, 'unread')) !== undefined);
  check('persistence: restarted -> viewed one stays clear, running one is not assumed', (await stays(b, 'none')) && (await stays(c, 'none')));
  await a.activate();
  check('persistence: viewed after the restart -> gone, entry deleted', (await is(a, 'none')) !== undefined && (await until(async () => (await page.entries()).length === 0, 2000)) !== undefined);
  await front.activate();
  await a.reload();
  await sleep(700);
  check('persistence: reloaded after viewing -> stays clear', await stays(a, 'none'));

  await b.js('void run(1500)');
  await is(b, 'unread');
  await page.put({ 'unread:0': 'damaged', 'unread:1': 1 });
  await page.choose('withdraw');
  check('persistence: consent withdrawn -> original icon, every entry deleted', (await is(b, 'none')) !== undefined && (await page.stored()) === '{"consent":false}');
  await page.choose('agree');
  await b.reload();
  await sleep(700);
  check('persistence: agreed again -> old marks do not come back', await stays(b, 'none'));
  for (const t of [a, b, c, twin, front]) await t.close().catch(() => undefined);
}

/** The number on the toolbar icon, and the list on the extension's page. */
async function unreadList() {
  const front = await openTab();
  const page = await consentPage(id);
  const badge = (text) => until(async () => (await page.badge()) === text, 3000);
  const rows = () => page.js(`JSON.stringify([...document.querySelectorAll('#unreadList button')].map((b) => b.innerText.split('\\n')))`);
  const lists = (expected) => until(async () => (await rows()) === JSON.stringify(expected), 4000);
  const red = (tab) => until(async () => (await tab.shown()) === 'unread', 6000);
  const click = (n) => page.js(`document.querySelectorAll('#unreadList button')[${n}].click()`);
  const visible = (tab) => until(async () => (await tab.js('document.visibilityState')) === 'visible', 3000);
  check('unread-list: nothing unread -> no number, empty list', (await badge('')) !== undefined && (await rows()) === '[]' && !(await page.js('unreadNone.hidden')));
  const [a, b] = [await openTab('https://claude.ai/code/a', false, front), await openTab('https://cursor.com/agents/b', false, front)];
  const [w] = [await openTab('https://claude.ai/code/w', true)]; // another window
  await front.activate();
  await a.js(`named('release-notes')`);
  await b.js(`void (document.title = 'Cursor Agents')`);
  await sleep(SETTLE_MS);
  await a.js('run(1500)');
  await red(a);
  check('unread-list: one unread -> "1", listed by name', (await badge('1')) !== undefined && (await lists([['release-notes', 'Claude']])) !== undefined, await rows());
  await b.js('run(1500)');
  await red(b);
  check('unread-list: second one -> "2", newest first, service only if there is no name', (await badge('2')) !== undefined && (await lists([['Cursor'], ['release-notes', 'Claude']])) !== undefined, await rows());
  await a.js(`void history.pushState(null, '', '/code/next')`);
  await a.js(`void out.appendChild(document.createElement('i'))`);
  await sleep(1000);
  await page.js('location.reload()');
  await sleep(700);
  check('unread-list: no open tab with it -> counted apart', (await lists([['Cursor']])) !== undefined && / 1$/.test(await page.js('unreadRestText.innerText')) && (await page.badge()) === '2', await page.js('unreadRestText.innerText'));
  await page.js('unreadClear.click()');
  check('unread-list: those marked as read -> the listed one stays', (await badge('1')) !== undefined && (await page.js('unreadRest.hidden')) && (await lists([['Cursor']])) !== undefined);
  await click(0);
  check('unread-list: click -> goes to that tab, red dot and number gone', (await visible(b)) !== undefined && (await until(async () => (await b.shown()) === 'none', 3000)) !== undefined && (await badge('')) !== undefined);
  await front.activate();

  // The name of the conversation before must not name the next one: the row is still the old one's.
  await sleep(SETTLE_MS);
  await a.js('run(1500)');
  await red(a);
  check('unread-list: name left over from another conversation -> not used', (await lists([['Claude']])) !== undefined, await rows());
  const listed = async (names, expected) => {
    await a.js(`named(${names})`);
    await page.js('location.reload()');
    await sleep(700);
    return (await lists([expected])) !== undefined;
  };
  check('unread-list: sidebar row already at the next session -> no name', await listed(`'next', 'third', '/code/third'`, ['Claude']), await rows());
  check('unread-list: heading and row disagree -> no name', await listed(`'next', 'release-notes'`, ['Claude']), await rows());
  check('unread-list: heading and row agree -> the new name', await listed(`'next'`, ['next', 'Claude']), await rows());
  check('unread-list: renamed -> the name it has now', await listed(`'renamed'`, ['renamed', 'Claude']), await rows());
  check('unread-list: no current row in the sidebar -> the heading', await listed(`'renamed', null`, ['renamed', 'Claude']), await rows());
  check('unread-list: no heading -> no name', await listed(`null, 'renamed'`, ['Claude']), await rows());
  await w.js(`named('other window')`);
  await sleep(SETTLE_MS);
  await w.js('run(1500)');
  const marked = (await w.observed()) ? undefined : await red(w);
  if (marked === undefined) console.log('SKIP  unread-list: a tab in another window  (it was in front here)');
  else {
    await lists([['other window', 'Claude'], ['Claude']]);
    await click(0);
    check('unread-list: a tab in another window -> viewed', (await until(async () => (await w.shown()) === 'none', 3000)) !== undefined);
  }
  await page.put(Object.fromEntries(Array.from({ length: 120 }, (_, i) => [`unread:${String(i).padStart(32, '0')}`, Date.now()])));
  check('unread-list: more than 99 -> "99+"', (await badge('99+')) !== undefined, await page.badge());
  await page.choose('withdraw');
  check('unread-list: consent withdrawn -> no number, list hidden', (await badge('')) !== undefined && (await page.js('unread.hidden')) && (await until(async () => (await rows()) === '[]', 2000)) !== undefined);
  await page.choose('agree');
  for (const t of [a, b, w, page, front]) await t.close();
}

/** Runs code in the extension's worker, starting it if necessary. */
async function worker() {
  let info;
  await until(async () => {
    const { targetInfos } = await send('Target.getTargets');
    return (info = targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(id)));
  }, 5000);
  if (!info) throw new Error('worker is not running');
  const { sessionId } = await send('Target.attachToTarget', { targetId: info.targetId, flatten: true });
  return {
    js: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    stop: () => send('Target.closeTarget', { targetId: info.targetId }),
  };
}

/**
 * Chrome's permission prompt cannot be answered from here. This loads a copy
 * whose manifest grants the optional permissions from the start; the scripts
 * are the same.
 */
async function withEverythingGranted(test) {
  await send('Extensions.uninstall', { id });
  const copy = mkdtempSync(join(tmpdir(), 'ai-tab-unread-granted-'));
  cpSync(dist, copy, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(copy, 'manifest.json'), 'utf8'));
  manifest.permissions.push(...manifest.optional_permissions);
  manifest.host_permissions = manifest.optional_host_permissions;
  delete manifest.optional_permissions;
  delete manifest.optional_host_permissions;
  writeFileSync(join(copy, 'manifest.json'), JSON.stringify(manifest));
  try {
    await load(copy);
    const page = await consentPage(id);
    await page.choose('agree');
    await test(page);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

/** Reports that come close together, twice or while the user withdraws. */
async function notificationTiming() {
  const front = await openTab();
  await withEverythingGranted(async (page) => {
    const a = await openTab('https://claude.ai/code/a', false, front);
    const sw = await worker();
    await sw.js(`globalThis.log = []; chrome.runtime.onMessage.addListener((m) => { if (m.type === 'completed') globalThis.got = [m]; }); { const create = chrome.notifications.create; chrome.notifications.create = (id, o) => { log.push(id); return create.call(chrome.notifications, id, o); }; }`);
    const log = async () => JSON.parse(await sw.js('JSON.stringify(log)'));
    const count = async (n) => {
      await until(async () => (await log()).length >= n, 6000);
      await sleep(1500);
      return (await log()).length;
    };
    await sleep(SETTLE_MS);
    await a.js('run(1500).then(() => new Promise((r) => setTimeout(r, 900))).then(() => void run(4000))');
    check('notification timing: the next run starts right after the end -> the end is announced', (await count(1)) === 1);
    check('notification timing: that run ends too -> second one', (await count(2)) === 2);

    // The report itself, once more: at once, 91 s later by the worker's clock, and with equal times.
    const [report] = JSON.parse(await sw.js('JSON.stringify(got)'));
    const again = (change = {}) => a.inExtension(`chrome.runtime.sendMessage(${JSON.stringify({ ...report, ...change })})`);
    let before = (await log()).length;
    await again();
    await sw.js(`{ const now = Date.now; Date.now = () => now() + 91_000; }`);
    await again();
    check('notification timing: same report again, at once and after 91 s -> none', (await count(before + 1)) === before);
    before = (await log()).length;
    const same = { startedAt: report.endedAt + 1, endedAt: report.endedAt + 1 };
    await again(same);
    await again(same);
    check('notification timing: start and end in the same ms, sent twice -> one', (await count(before + 2)) === before + 1);

    // Consent is withdrawn and given again while a report is being prepared, which takes longer than usual here.
    await sleep(SETTLE_MS);
    await a.inExtension(`{ const digest = crypto.subtle.digest.bind(crypto.subtle); crypto.subtle.digest = async (...x) => { globalThis.preparing = (globalThis.preparing ?? 0) + 1; await new Promise((r) => setTimeout(r, 4000)); return digest(...x); }; }`);
    const quiet = (await log()).length;
    const heard = await sw.js('JSON.stringify(got)');
    await a.js('run(1500)');
    await sleep(4500); // the run, and the second before a report is prepared
    await page.flip();
    await sleep(5500);
    check('notification timing: withdrawn and agreed again while a report is being prepared -> not sent', (await log()).length === quiet && (await sw.js('JSON.stringify(got)')) === heard, `${(await log()).length - quiet} shown`);
    await a.reload(); // the usual speed again
    await sleep(SETTLE_MS);

    // The record of a completion is being written when the user withdraws.
    const shown = (await log()).length;
    await sleep(SETTLE_MS);
    await sw.js(`{ const area = chrome.storage.session, set = area.set; area.set = async (x) => { globalThis.saving = true; await new Promise((r) => setTimeout(r, 1500)); await set.call(area, x); globalThis.saved = true; }; }`);
    await a.js('run(1500)');
    await until(() => sw.js('globalThis.saving === true'), 6000);
    await page.choose('withdraw');
    const written = await until(() => sw.js('globalThis.saved === true'), 4000);
    await sleep(500);
    const kept = await sw.js('chrome.storage.session.get().then((s) => JSON.stringify(s))');
    check('notification timing: withdrawn while a record is being written -> nothing kept or shown', written !== undefined && kept === '{}' && (await count(0)) === shown, `${written} ${kept}`);
    await a.close();
  });
  await front.close();
}

/** ChatGPT: nothing before it is turned on, then the same scenarios as the other services. */
async function chatGpt() {
  const url = 'https://chatgpt.com/c/fixture';
  const front = await openTab();
  const nothing = async (tab) => {
    const seen = new Set();
    void tab.js('run(1500)');
    await until(async () => void seen.add(await tab.shown()), 5000);
    return [...seen].join() === 'none';
  };
  let tab = await openTab(url, false, front);
  await sleep(SETTLE_MS);
  check('chatgpt: not turned on -> no dot', await nothing(tab));
  await tab.close();
  await withEverythingGranted(async (page) => {
    await until(async () => (await page.stored()).includes('"chatgpt":1'), 3000);
    await scenarios('chatgpt', url);
    tab = await openTab('https://chatgpt.com/settings/x', false, front);
    await tab.js(`pill.innerHTML = ''; void history.pushState(null, '', '/c/later')`);
    await tab.js(`pill.innerHTML = '<p data-talvt-turn-state="complete"></p>'`);
    await sleep(SETTLE_MS);
    await tab.js('run(1500)');
    check('chatgpt: opened on another page, then a conversation -> red', (await until(async () => (await tab.shown()) === 'unread', 5000)) !== undefined);
    await page.remove('chatgpt');
    check('chatgpt: turned off -> original icon at once', (await until(async () => (await tab.shown()) === 'none', 1500)) !== undefined);
    check('chatgpt: turned off -> no dot for the next run', await nothing(tab));
    const claude = await openTab('https://claude.ai/code/still', false, front);
    await sleep(SETTLE_MS);
    await claude.js('run(1500)');
    check('chatgpt: turned off -> Claude works on', (await until(async () => (await claude.shown()) === 'unread', 5000)) !== undefined);
    await claude.close();
    await tab.close();
  });
  await front.close();
}

/**
 * Notifications: off as shipped, then with the permission granted.
 */
async function notifications() {
  const at = (path) => `https://claude.ai/code/${path}`;
  const is = (tab, name) => until(async () => (await tab.shown()) === name, 5000);
  const front = await openTab();

  // As shipped: the permission is optional and not granted.
  const off = await openTab(at('off'), false, front);
  await sleep(SETTLE_MS);
  await off.js('run(1500)');
  check('notifications: not turned on -> red dot as usual', (await is(off, 'unread')) !== undefined);
  await sleep(2500);
  let sw = await worker();
  check('notifications: not turned on -> API absent, nothing kept', (await sw.js('chrome.storage.session.get().then((s) => typeof chrome.notifications + JSON.stringify(s))')) === 'undefined{}');
  await off.close();

  await withEverythingGranted(async (page) => {
    sw = await worker();
    // Every notification that is shown is written down.
    await sw.js(`globalThis.log = []; { const create = chrome.notifications.create; chrome.notifications.create = (id, o) => { log.push([id, o.title, o.message, Object.keys(o).sort().join()]); return create.call(chrome.notifications, id, o); }; }`);
    const log = async () => JSON.parse(await sw.js('JSON.stringify(log)'));
    const count = async (n) => {
      await until(async () => (await log()).length >= n, 6000);
      await sleep(1500);
      return (await log()).length;
    };
    const [a, twin, b] = [await openTab(at('a'), false, front), await openTab(at('a'), false, front), await openTab(at('b'), false, front)];
    await sleep(SETTLE_MS);
    await a.js('run(1500)');
    check('notifications: one background completion -> one', (await count(1)) === 1);
    const [first] = await log();
    check('notifications: name of the conversation, service and fixed text only', /^tab-\d+$/.test(first[0]) && first[1] === 'fixture' && /^(Claude: the run has ended\.|Claude：作業が終了しました。)$/.test(first[2]) && first[3] === 'iconUrl,message,title,type', JSON.stringify(first));
    check('notifications: Chrome accepted it', (await sw.js('chrome.notifications.getAll().then((all) => Object.keys(all).join())')) === first[0]);
    check('notifications: the dot is still red', (await a.shown()) === 'unread');
    await sleep(SETTLE_MS);
    await a.js('run(1500)');
    check('notifications: next completion while still red -> second one', (await count(2)) === 2);
    await a.reload();
    await is(a, 'unread');
    check('notifications: reload with a restored red dot -> none', (await count(3)) === 2);

    await sleep(SETTLE_MS);
    await Promise.all([a, twin].map((t) => t.js('run(1500)')));
    check('notifications: the same end seen by two tabs -> one', (await count(3)) === 3);
    await sleep(SETTLE_MS);
    await twin.js('run(1500)');
    check('notifications: the next run, seen by the second tab only, right after -> one more', (await count(4)) === 4);
    await b.js('ask(true)');
    await sleep(3000);
    check('notifications: waiting for the user -> none', (await b.shown()) === 'waiting' && (await count(5)) === 4);
    await b.js('ask(false)');
    await b.js('run(1500)');
    check('notifications: another conversation -> one more', (await count(5)) === 5);

    const click = (n) => sw.js(`chrome.notifications.onClicked.dispatch('${n}')`);
    const last = (await log()).at(-1)[0];
    await click(last);
    check('notifications: click -> goes to that tab, dot gone', (await until(async () => (await b.js('document.visibilityState')) === 'visible', 3000)) !== undefined && (await is(b, 'none')) !== undefined);
    await sleep(SETTLE_MS);
    await b.js('run(1500)');
    check('notifications: watched end -> none', (await count(6)) === 5);
    await front.activate();
    await b.js(`void history.pushState(null, '', '/code/other'); void out.appendChild(document.createElement('i'))`);
    await sleep(1500);
    await click(last);
    await sleep(1000);
    check('notifications: click after the tab moved on -> nothing happens', (await b.js('document.visibilityState')) === 'hidden');
    await b.close();
    await click(last);
    await sleep(500);
    check('notifications: click after the tab was closed -> nothing happens', (await front.js('document.visibilityState')) === 'visible');

    await page.js(`{ notifyNames.checked = false; notifyNames.dispatchEvent(new Event('change')); }`);
    await sleep(SETTLE_MS);
    await a.js('run(1500)');
    check('notifications: names turned off -> service only', (await count(6)) === 6 && (await log())[5][1] === 'Claude' && /^(The run has ended\.|作業が終了しました。)$/.test((await log())[5][2]), JSON.stringify((await log())[5]));
    await page.js(`{ notifyClaude.value = 'site'; notifyClaude.dispatchEvent(new Event('change')); }`);
    await sleep(SETTLE_MS);
    await a.js('run(1500)');
    check('notifications: left to the service -> none, still red', (await count(7)) === 6 && (await a.shown()) === 'unread');
    check('notifications: no name stored', !(await page.stored()).includes('fixture') && !(await sw.js('chrome.storage.session.get().then(JSON.stringify)')).includes('fixture'));

    await page.js(`{ notifyClaude.value = 'extension'; notifyClaude.dispatchEvent(new Event('change')); }`);
    await page.choose('withdraw');
    check('notifications: consent withdrawn -> settings deleted', (await until(async () => (await page.stored()) === '{"consent":false}', 2000)) !== undefined, await page.stored());
    await a.js('run(1500)');
    check('notifications: consent withdrawn -> cleared, none any more', (await count(7)) === 6 && (await sw.js('chrome.notifications.getAll().then((all) => Object.keys(all).length)')) === 0);
    for (const t of [a, twin]) await t.close();
  });
  await front.close();
}

/** Favicon alone, forced through the dev hook, for several icon setups. */
async function rendering() {
  const setups = {
    plain: '',
    'svg type, sizes any': 'icon=svg',
    'svg + png links': 'icon=multi',
    'no icon link': 'icon=none',
    'CSP without data:': 'csp=1',
  };
  for (const [name, query] of Object.entries(setups)) {
    const tab = await openTab(`https://claude.ai/code/fixture?${query}`);
    await tab.activate();
    const before = await tab.js('iconHtml()');
    const report = await tab.dev('unread');
    const badged = report.icons.length > 0 && report.icons.every((i) => i.badged && i.type === 'image/png' && i.sizes === '32x32');
    check(`render [${name}]: forced unread, every link is a 32x32 PNG`, badged && report.shown === 'unread');
    const blocked = query === 'csp=1';
    check(`render [${name}]: CSP block ${blocked ? 'reported' : 'absent'}`, report.blockedDataImages > 0 === blocked, `${report.blockedDataImages}`);
    await hold();
    check(`render [${name}]: forced working`, (await tab.dev('working')).shown === 'working');
    await hold();
    check(`render [${name}]: forced waiting`, (await tab.dev('waiting')).shown === 'waiting');
    await hold();
    await tab.dev('clear');
    check(`render [${name}]: cleared, icon markup identical`, (await tab.js('iconHtml()')) === before);
    await tab.close();
  }
}

try {
  const { product } = await send('Browser.getVersion');
  console.log(`${product} ${process.env.HEADFUL ? 'headful' : 'headless'}, artificial pages`);
  await load();
  if (selected.includes('consent')) {
    await consent(id);
    await load();
  }
  await (await consentPage(id)).choose('agree');
  for (const name of selected) {
    if (name === 'consent') continue;
    if (name === 'render') await rendering();
    else if (name === 'cursor-projects') await projects();
    else if (name === 'waiting') await waiting();
    else if (name === 'code-projects') await codeProjects();
    else if (name === 'persistence') await persistence();
    else if (name === 'unread-list') await unreadList();
    else if (name === 'notifications') await notifications();
    else if (name === 'notification-timing') await notificationTiming();
    else if (name === 'chatgpt') await chatGpt();
    else await scenarios(name, SERVICES[name]);
  }
  const extra = [...requested].filter((q) => !/^GET \/((chat|code|agents|projects|c|settings)\/|icon\.svg$|favicon\.ico$)/.test(q));
  check('requests: only the page and its own icon', extra.length === 0, extra.join(', '));
} finally {
  await quit(); // no child process may still write to the profile
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
console.log(failed ? `${failed} check(s) FAILED` : 'All checks passed');
process.exitCode = failed ? 1 : 0;
