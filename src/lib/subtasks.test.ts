import { describe, expect, it } from 'vitest';
import { makeTask } from '../test/factories';
import { ancestors, descendants, fixParents, followDate, progress, setDone } from './subtasks';

const link = (id: string, parentId: string | null) => ({ id, parentId });

describe('fixParents', () => {
  it('drops parents that are missing or the task itself', () => {
    expect(fixParents([link('a', 'gone'), link('b', 'b'), link('c', 'a')])).toEqual([
      link('a', null),
      link('b', null),
      link('c', 'a'),
    ]);
  });

  it('breaks loops without unhooking tasks that only hang off one', () => {
    const fixed = fixParents([link('c', 'a'), link('a', 'b'), link('b', 'a')]);
    expect(fixed).toEqual([link('c', 'a'), link('a', null), link('b', 'a')]);
  });
});

describe('walking the tree', () => {
  const tasks = [link('root', null), link('a', 'root'), link('b', 'root'), link('a1', 'a'), link('x', null)];

  it('finds everything below a task', () => {
    expect(
      descendants(tasks, 'root')
        .map((t) => t.id)
        .sort(),
    ).toEqual(['a', 'a1', 'b']);
    expect(descendants(tasks, 'root', (t) => t.id !== 'a').map((t) => t.id)).toEqual(['b']);
  });

  it('finds the path down from the top', () => {
    expect(ancestors(tasks, 'a1').map((t) => t.id)).toEqual(['root', 'a']);
    expect(ancestors(tasks, 'x')).toEqual([]);
  });

  it('counts finished children', () => {
    const list = [
      makeTask({ id: 'p' }),
      makeTask({ parentId: 'p', done: true }),
      makeTask({ parentId: 'p' }),
      makeTask({ parentId: 'other', done: true }),
    ];
    expect(progress(list, 'p')).toEqual({ done: 1, total: 2 });
  });
});

describe('setDone', () => {
  const tasks = [
    makeTask({ id: 'p' }),
    makeTask({ id: 'open', parentId: 'p' }),
    makeTask({ id: 'earlier', parentId: 'p', done: true, doneAt: 5 }),
    makeTask({ id: 'deep', parentId: 'open' }),
  ];

  it('finishes the open tasks below along with the parent', () => {
    const done = setDone(tasks, 'p', true, 100);
    expect(done.map((t) => [t.id, t.done, t.doneAt])).toEqual([
      ['p', true, 100],
      ['open', true, 100],
      ['earlier', true, 5],
      ['deep', true, 100],
    ]);
  });

  it('reopens only what was finished together with it', () => {
    const reopened = setDone(setDone(tasks, 'p', true, 100), 'p', false, 200);
    expect(reopened.map((t) => [t.id, t.done])).toEqual([
      ['p', false],
      ['open', false],
      ['earlier', true],
      ['deep', false],
    ]);
  });
});

describe('followDate', () => {
  it('moves the open sub-tasks that were on the same day', () => {
    const tasks = [
      makeTask({ id: 'p', date: '2026-12-10' }),
      makeTask({ id: 'same', parentId: 'p', date: '2026-12-10', start: 600, end: 630 }),
      makeTask({ id: 'other', parentId: 'p', date: '2026-12-14' }),
      makeTask({ id: 'under-other', parentId: 'other', date: '2026-12-10' }),
      makeTask({ id: 'finished', parentId: 'p', date: '2026-12-10', done: true }),
    ];
    const moved = followDate(tasks, 'p', '2026-12-10', '2026-12-11', 1);
    expect(moved.map((t) => [t.id, t.date])).toEqual([
      ['p', '2026-12-10'],
      ['same', '2026-12-11'],
      ['other', '2026-12-14'],
      ['under-other', '2026-12-10'],
      ['finished', '2026-12-10'],
    ]);
    expect(moved[1]).toMatchObject({ start: 600, end: 630 });
    expect(followDate(tasks, 'p', '2026-12-10', null, 1)[1]).toMatchObject({ date: null, start: null, end: null });
  });
});
