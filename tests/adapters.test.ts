import { beforeEach, describe, expect, it } from 'vitest';
import { adapterFor, claudeChat, claudeCode, cursorAgents } from '../src/adapters/sites.ts';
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
    expect(adapterFor(u('https://cursor.com/pricing'))).toBeUndefined();
    expect(adapterFor(u('https://evil.example/claude.ai/chat/1'))).toBeUndefined();
    expect(adapterFor(u('https://claude.ai.evil.example/chat/1'))).toBeUndefined();
  });

  it('derives conversation keys from the URL path only', () => {
    expect(claudeChat.read(document, u('https://claude.ai/chat/abc-123')).conversationKey).toBe('claude-chat:abc-123');
    expect(claudeChat.read(document, u('https://claude.ai/new')).conversationKey).toBeUndefined();
    expect(claudeCode.read(document, u('https://claude.ai/code/s_1')).conversationKey).toBe('claude-code:s_1');
    expect(cursorAgents.read(document, u('https://cursor.com/agents/bc-42')).conversationKey).toBe('cursor-agent:bc-42');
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
