import { describe, expect, it } from 'vitest';
import { MAX_NAME, nameFrom, ThreadName } from '../src/core/thread-name.ts';

describe('nameFrom', () => {
  it.each([
    ['release-2-coordinator', 'release-2-coordinator'],
    ['release-notes | Claude Code', 'release-notes'],
    ['Fix the login - Claude', 'Fix the login'],
    ['Refactor – Cursor Agents', 'Refactor'],
    ['旅行の計画 - ChatGPT', '旅行の計画'],
    ['ChatGPT - Budget', 'Budget'],
    ['(3) Budget', 'Budget'],
    ['Notes about Claude', 'Notes about Claude'],
    ['cursor-fix', 'cursor-fix'],
    ['a\n\t b\u202egnp', 'a b gnp'],
    ['👩‍💻 pair', '👩‍💻 pair'],
  ])('%j -> %j', (title, name) => expect(nameFrom(title)).toBe(name));

  it.each(['', '  ', 'Claude', 'Claude Code', '(2) ChatGPT', 'Cursor Agents', 'New chat', '新しいチャット - Claude', 'Untitled | Claude', '- Claude', 'ChatGPT -', 'Agents | Cursor'])(
    '%j names no conversation',
    (title) => expect(nameFrom(title)).toBeUndefined(),
  );

  it('long names are shortened, whole characters only', () => {
    const name = nameFrom('😀'.repeat(200));
    expect(Array.from(name ?? '')).toHaveLength(MAX_NAME);
    expect(name?.endsWith('😀…')).toBe(true);
  });
});

describe('ThreadName', () => {
  it('a title left over from the conversation before is not used', () => {
    const names = new ThreadName();
    names.update('a', 'First');
    expect(names.get('a', 'First')).toBe('First');
    names.update('b', 'First');
    expect(names.get('b', 'First')).toBeUndefined();
    expect(names.get('b', 'Second')).toBe('Second');
    names.update('b', 'Second');
    names.update('b', 'First'); // renamed to the same name
    expect(names.get('b', 'First')).toBe('First');
  });
  it('the first conversation of a page has its name at once', () => {
    const names = new ThreadName();
    names.update(undefined, 'First');
    names.update('a', 'First');
    expect(names.get('a', 'First')).toBe('First');
    names.update(undefined, 'First');
    names.update('b', 'First'); // by way of a start page
    expect(names.get('b', 'First')).toBeUndefined();
  });
  it('moved on, or a chat without an id -> none; renamed -> the new name', () => {
    const names = new ThreadName();
    names.update('a', 'First');
    expect([names.get('b', 'Second'), names.get(undefined, 'First'), names.get('a', 'Renamed')]).toEqual([undefined, undefined, 'Renamed']);
  });
});
