import { beforeEach, describe, expect, it } from 'vitest';
import { adapterFor, chatGpt, claudeChat, claudeCode, cursorAgents, cursorProjects } from '../src/adapters/sites.ts';
import * as fx from './fixtures/dom.ts';

const u = (s: string): URL => new URL(s);
const set = (html: string): void => {
  document.body.innerHTML = html;
};

describe('adapter routing', () => {
  it('routes URLs to the right adapter', () => {
    expect(adapterFor(u('https://claude.ai/chat/abc-123'))?.id).toBe('claude-chat');
    expect(adapterFor(u('https://claude.ai/new'))?.id).toBe('claude-chat');
    expect(adapterFor(u('https://claude.ai/code/session_01X'))?.id).toBe('claude-code-web');
    expect(adapterFor(u('https://claude.ai/code'))?.id).toBe('claude-code-web');
    expect(adapterFor(u('https://claude.ai/codex'))?.id).toBe('claude-chat');
    expect(adapterFor(u('https://cursor.com/agents/bc-42'))?.id).toBe('cursor-web-agents');
    expect(adapterFor(u('https://cursor.com/projects/p1'))?.id).toBe('cursor-projects');
    expect(adapterFor(u('https://www.cursor.com/projects/p1/bc-2'))?.id).toBe('cursor-projects');
    expect(adapterFor(u('https://cursor.com/projectsfoo'))).toBeUndefined();
    expect(adapterFor(u('https://cursor.com/pricing'))).toBeUndefined();
    expect(adapterFor(u('https://evil.example/claude.ai/chat/1'))).toBeUndefined();
    expect(adapterFor(u('https://claude.ai.evil.example/chat/1'))).toBeUndefined();
  });

  it('derives conversation keys from the URL path only', () => {
    expect(claudeChat.read(document, u('https://claude.ai/chat/abc-123')).conversationKey).toBe('claude-chat:abc-123');
    expect(claudeChat.read(document, u('https://claude.ai/new')).conversationKey).toBeUndefined();
    expect(claudeCode.read(document, u('https://claude.ai/code/s_1')).conversationKey).toBe('claude-code:s_1');
    const code = (path: string): string | undefined => claudeCode.read(document, u(`https://claude.ai/code${path}`)).conversationKey;
    expect(code('/project/chan_1')).toBe('claude-code-project:chan_1');
    expect(code('/project/chan_2')).toBe('claude-code-project:chan_2');
    expect(code('/project/chan_1?thread=cse_9')).toBe('claude-code-project:chan_1');
    expect(code('/projector')).toBe('claude-code:projector');
    for (const path of ['', '/', '/project', '/project/', '/projects', '/projects/browse', '/sessions', '/routines', '/routines/x']) expect(code(path)).toBeUndefined();
    expect(cursorAgents.read(document, u('https://cursor.com/agents/bc-42')).conversationKey).toBe('cursor-agent:bc-42');
    const project = (path: string): string | undefined => cursorProjects.read(document, u(`https://cursor.com${path}`)).conversationKey;
    expect(project('/projects/p1')).toBe('cursor-project:p1');
    expect(project('/projects/p1/bc-2')).toBe('cursor-project:p1');
    expect(project('/projects/newsletter')).toBe('cursor-project:newsletter');
    for (const path of ['/projects', '/projects/', '/projects/new', '/projects/join/x', '/projects/templates/x']) expect(project(path)).toBeUndefined();
  });
});

describe('name of a Claude Code session', () => {
  const heading = (name: string, attributes = ''): string => `<div data-title-lead ${attributes}><h2 aria-label="${name}">${name}</h2></div>`;
  const row = (name: string, path = '/code/s_1', current = 'aria-current="page"'): string => `<a data-row-main-button ${current} href="https://claude.ai${path}"><div>${name}</div><div>Running</div></a>`;
  const label = (html: string): unknown => {
    set(html);
    return claudeCode.label?.(document, u('https://claude.ai/code/s_1'));
  };
  it.each([
    ['heading and row agree', heading('Fix login') + row('Fix login') + row('Other', '/code/s_2', ''), { text: 'Fix login', confirmed: true }],
    ['no row', heading('Fix login'), { text: 'Fix login', confirmed: false }],
    ['the row has another name', heading('Fix login') + row('Other'), undefined],
    ['the row is already at the next session', heading('Fix login') + row('Other', '/code/s_2'), undefined],
    ['the same name, but another session', heading('Fix login') + row('Fix login', '/code/s_2'), undefined],
    ['two current rows that differ', heading('Fix login') + row('Fix login') + row('Other', '/code/s_2'), undefined],
    ['two headings', heading('Fix login') + heading('Other') + row('Fix login'), undefined],
    ['a hidden heading is ignored', heading('Old', 'hidden') + heading('Fix login') + row('Fix login'), { text: 'Fix login', confirmed: true }],
    ['only a hidden heading', heading('Fix login', 'aria-hidden="true"') + row('Fix login'), undefined],
    ['a row only', row('Fix login'), undefined],
    ['an empty heading', heading(' ') + row(' '), undefined],
    ['the name of an inner chat', '<header><button data-action="name">Inner chat</button></header>', undefined],
  ])('%s', (_, html, expected) => expect(label(html)).toEqual(expected));
  it.each([
    ['title and both rows agree', 'Shop - Claude Code', row('Shop', '/code/project/p1') + row('Shop', '/code/project/p1'), { text: 'Shop', confirmed: true }],
    ['the second row is in a folded part, its icon right after the name', 'Shop - Claude Code', `<div style="display:none">${row('Shop\ue0b7', '/code/project/p1')}</div>${row('Shop', '/code/project/p1')}`, { text: 'Shop', confirmed: true }],
    ['only the row in the folded part', 'Shop - Claude Code', `<div style="display:none">${row('Shop\ue0b7', '/code/project/p1')}</div>`, { text: 'Shop', confirmed: false }],
    ['a name with a dash', 'Shop - new - Claude Code', row('Shop - new', '/code/project/p1'), { text: 'Shop - new', confirmed: true }],
    ['a name that is cut', `${'x'.repeat(100)} - Claude Code`, row('x'.repeat(100), '/code/project/p1'), { text: `${'x'.repeat(79)}…`, confirmed: true }],
    ['no row', 'Shop - Claude Code', '', { text: 'Shop', confirmed: false }],
    ['the title is still that of the last project', 'Old - Claude Code', row('Shop', '/code/project/p1'), undefined],
    ['the row is already at the next project', 'Shop - Claude Code', row('Other', '/code/project/p2'), undefined],
    ['the title names nothing', 'Claude Code', row('Shop', '/code/project/p1'), undefined],
    ['the heading of a session is not used', 'Claude Code', heading('Shop') + row('Shop', '/code/project/p1'), undefined],
  ])('project: %s', (_, title, html, expected) => {
    set(html);
    document.title = title;
    expect(claudeCode.label?.(document, u('https://claude.ai/code/project/p1?thread=t1'))).toEqual(expected);
  });
  it('the other services have none: their title is used', () => {
    expect([claudeChat, cursorAgents, cursorProjects, chatGpt].map((a) => a.label)).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('ChatGPT', () => {
  const read = (path: string, ...states: string[]): string => {
    // The sidebar is always busy.
    set(`<nav><div aria-busy="true"></div></nav><main>${states.map((s) => `<div data-talvt-turn-state="${s}"></div>`).join('')}<form><div contenteditable="true"></div></form></main>`);
    const o = chatGpt.read(document, u(`https://chatgpt.com${path}`));
    return `${o.state} ${o.conversationKey ?? '-'}`;
  };
  it.each([
    ['/c/a-1', ['complete', 'complete'], 'IDLE chatgpt:a-1'],
    ['/c/a-1', ['complete', 'in_progress'], 'WORKING chatgpt:a-1'],
    ['/c/a-1', ['in_progress', 'complete'], 'IDLE chatgpt:a-1'], // only the last turn can be running
    ['/c/a-1', ['complete', 'something_new'], 'UNKNOWN chatgpt:a-1'],
    ['/c/a-1', [], 'UNKNOWN chatgpt:a-1'], // still loading
    ['/g/g-x/c/b2', ['complete'], 'IDLE chatgpt:b2'],
    ['/c/WEB:1-2', ['in_progress'], 'WORKING -'], // not an id that tells conversations apart
    ['/', [], 'IDLE -'],
    ['/', ['in_progress'], 'WORKING -'],
    ['/g/g-p-1/project', [], 'IDLE -'],
    ['/codex', [], 'UNKNOWN -'],
    ['/settings/usage', [], 'UNKNOWN -'],
  ])('%s with turns %j -> %s', (path, states, expected) => {
    expect(read(path, ...states)).toBe(expected);
  });
  it('only on chatgpt.com', () => {
    expect(adapterFor(u('https://chatgpt.com/c/1'))?.id).toBe('chatgpt');
    for (const s of ['https://chatgpt.com.evil.example/c/1', 'https://help.chatgpt.com/', 'https://openai.com/']) expect(adapterFor(u(s))).toBeUndefined();
  });
});

describe('adapter state reads (artificial fixtures)', () => {
  beforeEach(() => set(''));
  const chat = u('https://claude.ai/chat/x');

  it('IDLE when only a composer is present', () => {
    set(fx.composerIdle);
    expect(claudeChat.read(document, chat)).toMatchObject({ state: 'IDLE', confidence: 'observed' });
  });
  it('WORKING when streaming markers / stop button present', () => {
    set(fx.claudeStreaming);
    expect(claudeChat.read(document, chat).state).toBe('WORKING');
    set(fx.genericStopButton);
    expect(cursorAgents.read(document, u('https://cursor.com/agents/a')).state).toBe('WORKING');
  });
  it('Claude Code: aria-busy decides, not the permanent stop button or streaming gaps', () => {
    const read = (busy: boolean, streaming: boolean): string => {
      set(fx.codeWeb(busy, streaming));
      return claudeCode.read(document, u('https://claude.ai/code/a')).state;
    };
    expect(read(false, false)).toBe('IDLE');
    expect(read(true, true)).toBe('WORKING');
    expect(read(true, false)).toBe('WORKING');
    expect(read(false, false)).toBe('IDLE');
  });
  it.each(Object.entries(fx.codeCards))('Claude Code: %s prompt -> WAITING, busy or not; answered -> WORKING', (_, card) => {
    const read = (html: string): string => {
      set(html);
      return claudeCode.read(document, u('https://claude.ai/code/a')).state;
    };
    expect(read(fx.codeWeb(true, false) + card)).toBe('WAITING');
    expect(read(fx.codeWeb(false, false) + card)).toBe('WAITING');
    expect(read(fx.codeWeb(true, false))).toBe('WORKING');
  });
  it('Claude Code projects: an empty place for a prompt is none, an open question is one', () => {
    const read = (html: string, path = 'project/p1'): string => {
      set(html);
      return claudeCode.read(document, u(`https://claude.ai/code/${path}`)).state;
    };
    const { emptyCard, question, answered } = fx.codeProject;
    expect(read(fx.codeWeb(false, false) + emptyCard)).toBe('IDLE');
    expect(read(fx.codeWeb(true, false) + emptyCard)).toBe('WORKING');
    expect(read(fx.codeWeb(false, false) + emptyCard + question)).toBe('WAITING');
    expect(read(fx.codeWeb(false, false) + emptyCard + answered)).toBe('IDLE');
    expect(read(fx.codeWeb(true, false) + answered + question)).toBe('WAITING');
    for (const card of Object.values(fx.codeCards)) expect(read(fx.codeWeb(false, false) + emptyCard + card)).toBe('WAITING');
    // Recorded in projects only.
    expect(read(fx.codeWeb(false, false) + question, 's_1')).toBe('IDLE');
  });
  it('Claude Code: a card that is not rendered is no prompt', () => {
    set(fx.codeWeb(false, false) + fx.codeCards.permission);
    const card = document.querySelector('[data-approval-card-root]') as HTMLElement;
    card.checkVisibility = () => false;
    expect(claudeCode.read(document, u('https://claude.ai/code/a')).state).toBe('IDLE');
  });
  it('Claude Code: buttons and dialogs that only look like a prompt are not one', () => {
    for (const html of [
      '<button aria-label="Allow once">Allow once</button><button>許可</button><button>拒否</button>',
      '<div role="dialog"><form><input type="radio"><button type="submit">Submit</button></form></div>',
    ]) {
      set(fx.codeWeb(false, false) + html);
      expect(claudeCode.read(document, u('https://claude.ai/code/a')).state).toBe('IDLE');
      set(fx.codeWeb(true, false) + html);
      expect(claudeCode.read(document, u('https://claude.ai/code/a')).state).toBe('WORKING');
    }
  });
  it('other services never report WAITING, even with the same attribute', () => {
    for (const [adapter, url] of [
      [claudeChat, 'https://claude.ai/chat/x'],
      [cursorAgents, 'https://cursor.com/agents/a'],
      [cursorProjects, 'https://cursor.com/projects/p1'],
      [chatGpt, 'https://chatgpt.com/c/1'],
    ] as const) {
      set(fx.composerIdle + fx.codeCards.permission);
      expect(adapter.read(document, u(url)).state).not.toBe('WAITING');
    }
  });
  it('Cursor: the short stop button decides, not the permanent aria-busy', () => {
    const read = (label?: string): string => {
      set(fx.cursorWeb(label));
      return cursorAgents.read(document, u('https://cursor.com/agents/a')).state;
    };
    expect(read()).toBe('IDLE');
    expect(read('実行を停止')).toBe('WORKING');
    expect(read('Stop')).toBe('WORKING');
    // Other buttons may carry an agent title or cancel something else.
    expect(read('「夜間バッチを停止する手順の調査」のメニュー')).toBe('IDLE');
    expect(read('Stop the nightly batch job when it fails: options')).toBe('IDLE');
    expect(read('Cancel')).toBe('IDLE');
  });
  describe('Cursor Projects', () => {
    const read = (o: Parameters<typeof fx.cursorProject>[0], path = '/projects/p1'): string => {
      set(fx.cursorProject(o));
      return cursorProjects.read(document, u(`https://cursor.com${path}`)).state;
    };
    it.each([false, true])('any agent working -> WORKING (English: %s)', (en) => {
      expect(read({ running: 1, en })).toBe('WORKING'); // child only: no stop button
      expect(read({ running: 3, en })).toBe('WORKING');
      expect(read({ stop: en ? 'Stop' : '実行を停止', en })).toBe('WORKING'); // parent only
      expect(read({ running: 2, stop: en ? 'Stop' : '停止', en })).toBe('WORKING');
    });
    it('all stopped -> IDLE; dots of other projects, links and aria-busy do not count', () => {
      expect(read({})).toBe('IDLE');
      expect(read({ idlePill: true })).toBe('IDLE');
    });
    it('nothing recognisable -> UNKNOWN', () => {
      expect(read({ composer: false })).toBe('UNKNOWN');
      expect(cursorProjects.read(document, u('https://cursor.com/projects/p1')).confidence).toBe('unknown');
    });
    it("a worker's page never reports the project as finished without the pill", () => {
      const worker = '/projects/p1/bc-2';
      expect(read({}, worker)).toBe('UNKNOWN');
      expect(read({ idlePill: true }, worker)).toBe('IDLE');
      expect(read({ running: 1 }, worker)).toBe('WORKING');
      expect(read({ stop: '停止' }, worker)).toBe('WORKING');
    });
    it('the pill does not change ordinary agent pages, and only projects hold the end', () => {
      set(fx.cursorProject({ running: 1 }));
      expect(cursorAgents.read(document, u('https://cursor.com/agents/a'))).toEqual({ conversationKey: 'cursor-agent:a', state: 'IDLE', confidence: 'observed' });
      set(fx.cursorProject());
      expect(cursorProjects.read(document, u('https://cursor.com/projects/p1')).holdMs).toBe(5000);
    });
  });
  it('ignores disabled stop buttons and unrelated labels', () => {
    set(fx.disabledStopButton);
    expect(claudeChat.read(document, chat).state).toBe('IDLE');
    set(fx.unrelatedStopWord);
    expect(claudeChat.read(document, chat).state).toBe('IDLE');
  });
  it('UNKNOWN (low confidence) when nothing recognisable is present', () => {
    set(fx.loadingShell);
    expect(claudeChat.read(document, chat)).toMatchObject({ state: 'UNKNOWN', confidence: 'unknown' });
  });
});
