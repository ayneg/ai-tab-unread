import { describe, expect, it } from 'vitest';
import { MAX_NAME, nameFrom, nameOf, ThreadName } from '../src/core/thread-name.ts';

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
    names.update('a', { title: 'First' });
    expect(names.get('a', { title: 'First' })).toBe('First');
    names.update('b', { title: 'First' });
    expect(names.get('b', { title: 'First' })).toBeUndefined();
    expect(names.get('b', { title: 'Second' })).toBe('Second');
    names.update('b', { title: 'Second' });
    names.update('b', { title: 'First' }); // renamed to the same name
    expect(names.get('b', { title: 'First' })).toBe('First');
  });
  it('the first conversation of a page has its name at once', () => {
    const names = new ThreadName();
    names.update(undefined, { title: 'First' });
    names.update('a', { title: 'First' });
    expect(names.get('a', { title: 'First' })).toBe('First');
    names.update(undefined, { title: 'First' });
    names.update('b', { title: 'First' }); // by way of a start page
    expect(names.get('b', { title: 'First' })).toBeUndefined();
  });
  it('moved on, or a chat without an id -> none; renamed -> the new name', () => {
    const names = new ThreadName();
    names.update('a', { title: 'First' });
    expect([names.get('b', { title: 'Second' }), names.get(undefined, { title: 'First' }), names.get('a', { title: 'Renamed' })]).toEqual([undefined, undefined, 'Renamed']);
  });
});

describe('a label instead of the title', () => {
  const label = (text: string, confirmed = false) => ({ label: { text, confirmed } });
  it('is the name as it stands', () => {
    expect([nameOf('(2) Fix login - Claude'), nameOf(' a\n b '), nameOf('New session'), nameOf('Claude Code')]).toEqual(['(2) Fix login - Claude', 'a b', undefined, undefined]);
  });
  it('none shown -> no name', () => {
    const names = new ThreadName();
    names.update('a', { label: undefined });
    expect(names.get('a', { label: undefined })).toBeUndefined();
  });
  it('left over from the conversation before: only if confirmed, also after a moment without one', () => {
    const names = new ThreadName();
    names.update('a', label('First'));
    names.update('b', { label: undefined });
    names.update('b', label('First'));
    expect(names.get('b', label('First'))).toBeUndefined();
    expect(names.get('b', label('First', true))).toBe('First'); // another one of the same name
    expect(names.get('b', label('Second'))).toBe('Second');
  });
  it('the label changes before the address -> named once confirmed', () => {
    const names = new ThreadName();
    names.update('a', label('First', true));
    names.update('a', label('Second'));
    names.update('b', label('Second', true));
    expect(names.get('b', label('Second', true))).toBe('Second');
  });
});
