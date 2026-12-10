import { describe, expect, it } from 'vitest';
import { emptyState, normalizeState } from './normalize';

describe('normalizeState', () => {
  it('turns anything unusable into an empty state', () => {
    expect(normalizeState(null)).toEqual(emptyState());
    expect(normalizeState('tasks')).toEqual(emptyState());
    expect(normalizeState({ tasks: 'nope', tags: [1, 2] })).toEqual(emptyState());
  });

  it('cleans up tasks', () => {
    const state = normalizeState({
      tags: [{ id: 'a', name: 'work', color: 'red' }],
      tasks: [
        { id: '1', title: 'Write', tagIds: ['a', 'gone'], date: '2026-12-10', start: 600, end: 540 },
        {
          id: '2',
          title: 'Inbox',
          start: 600,
          end: 660,
          sessions: [
            { start: 5, end: 1 },
            { start: 1, end: 5 },
          ],
        },
        { title: 'No id' },
      ],
    });
    expect(state.tags[0].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(state.tasks).toHaveLength(2);
    expect(state.tasks[0]).toMatchObject({ tagIds: ['a'], start: null, end: null, done: false });
    expect(state.tasks[1]).toMatchObject({ date: null, start: null, sessions: [{ start: 1, end: 5 }] });
  });

  it('fixes up repeat rules', () => {
    const state = normalizeState({
      routines: [
        { id: 'a', repeat: { type: 'weekly', interval: 0, days: [9, 'x'] } },
        { id: 'b', repeat: { type: 'monthly', day: 40 } },
        { id: 'c', repeat: 'often' },
      ],
    });
    expect(state.routines.map((r) => r.repeat)).toEqual([
      { type: 'weekly', interval: 1, days: [1] },
      { type: 'monthly', day: 31 },
      { type: 'daily', interval: 1 },
    ]);
  });

  it('forgets links to things that no longer exist', () => {
    const state = normalizeState({
      tasks: [{ id: '1', routineId: 'gone', routineDate: '2026-12-10' }],
      timer: { taskId: 'missing', start: 1 },
    });
    expect(state.tasks[0]).toMatchObject({ routineId: null, routineDate: null });
    expect(state.timer).toBeNull();
  });

  it('keeps only the first item with a given id', () => {
    const state = normalizeState({
      tasks: [
        { id: '1', title: 'First' },
        { id: '1', title: 'Second' },
      ],
    });
    expect(state.tasks.map((t) => t.title)).toEqual(['First']);
  });

  it('fills in updatedAt for older data', () => {
    const state = normalizeState({ tasks: [{ id: '1', createdAt: 42 }], deleted: { x: 5, y: 'soon' } });
    expect(state.tasks[0].updatedAt).toBe(42);
    expect(state.deleted).toEqual({ x: 5 });
  });
});
