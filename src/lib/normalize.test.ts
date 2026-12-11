import { describe, expect, it } from 'vitest';
import { emptyState, normalizeState } from './normalize';

describe('normalizeState', () => {
  it('turns anything unusable into an empty state', () => {
    expect(normalizeState(null)).toEqual(emptyState());
    expect(normalizeState('tasks')).toEqual(emptyState());
    expect(normalizeState({ tasks: 'nope', tags: [1, 2] })).toEqual(emptyState());
  });

  it('keeps sub-tasks under parents that exist', () => {
    const state = normalizeState({
      tasks: [
        { id: 'p', title: 'Thesis' },
        { id: 'c', title: 'Outline', parentId: 'p' },
        { id: 'lost', title: 'Orphan', parentId: 'gone' },
        { id: 'x', title: 'Loop one', parentId: 'y' },
        { id: 'y', title: 'Loop two', parentId: 'x' },
      ],
    });
    expect(state.tasks.map((t) => [t.id, t.parentId])).toEqual([
      ['p', null],
      ['c', 'p'],
      ['lost', null],
      ['x', null],
      ['y', 'x'],
    ]);
  });

  it('cleans up tasks', () => {
    const state = normalizeState({
      tags: [{ id: 'a', name: 'work', color: 'red' }],
      tasks: [
        {
          id: '1',
          title: 'Write',
          tagIds: ['a', 'gone'],
          date: '2026-12-10',
          deadline: '2026-12-12',
          start: 600,
          end: 540,
        },
        {
          id: '2',
          title: 'Inbox',
          deadline: 'friday',
          start: 600,
          end: 660,
          sessions: [
            { start: 5, end: 1 },
            { start: 1, end: 5 },
            { start: 6, end: 8, at: 9 },
            { start: 10, end: 12, at: 'later' },
          ],
        },
        { title: 'No id' },
      ],
    });
    expect(state.tags[0].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(state.tasks).toHaveLength(2);
    expect(state.tasks[0]).toMatchObject({
      tagIds: ['a'],
      deadline: '2026-12-12',
      start: null,
      end: null,
      done: false,
    });
    expect(state.tasks[1]).toMatchObject({ date: null, deadline: null, start: null });
    expect(state.tasks[1].sessions).toEqual([
      { start: 1, end: 5 },
      { start: 6, end: 8, at: 9 },
      { start: 10, end: 12 },
    ]);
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
      tasks: [{ id: '1', routineId: 'gone', routineDate: '2026-12-10', typeId: 'gone' }],
      routines: [{ id: 'r', typeId: 'gone' }],
      timers: [{ taskId: 'missing', start: 1 }],
    });
    expect(state.tasks[0]).toMatchObject({ routineId: null, routineDate: null, typeId: null });
    expect(state.routines[0].typeId).toBeNull();
    expect(state.timers).toEqual([]);
  });

  it('keeps one running timer per task and reads the old single timer', () => {
    const tasks = [{ id: 'a' }, { id: 'b' }];
    const state = normalizeState({
      tasks,
      timers: [
        { taskId: 'b', start: 20 },
        { taskId: 'b', start: 30 },
        { taskId: 'gone', start: 5 },
        { taskId: 'a', start: 'soon' },
      ],
      timer: { taskId: 'a', start: 10 },
    });
    expect(state.timers).toEqual([
      { taskId: 'a', start: 10 },
      { taskId: 'b', start: 20 },
    ]);
    expect(normalizeState({ tasks, timer: { taskId: 'a', start: 1 } }).timers).toEqual([{ taskId: 'a', start: 1 }]);
  });

  it('reads task types', () => {
    const state = normalizeState({
      types: [{ id: 'p', name: 'Problem set', updatedAt: 4 }, { id: 'x' }, { name: 'No id' }],
      tasks: [{ id: '1', typeId: 'p' }, { id: '2' }],
    });
    expect(state.types).toEqual([
      { id: 'p', name: 'Problem set', updatedAt: 4 },
      { id: 'x', name: 'type', updatedAt: 0 },
    ]);
    expect(state.tasks.map((t) => t.typeId)).toEqual(['p', null]);
  });

  it('reads time modes and the week they are painted on', () => {
    const state = normalizeState({
      modes: [
        { id: 's', name: 'Sleeping', color: '#82cfff', updatedAt: 2 },
        { id: 'f', name: 'Free', color: 'blue' },
      ],
      modeWeek: [
        {
          id: '1',
          spans: [
            { start: 400, end: 600, modeId: 'f' },
            { start: 0, end: 420, modeId: 's' },
            { start: 600, end: 700, modeId: 'gone' },
            { start: 900, end: 800, modeId: 'f' },
          ],
          updatedAt: 5,
        },
        { id: '9', spans: [] },
      ],
      modeDays: [
        { id: '2026-12-24', spans: [{ start: 600, end: 1440, modeId: 'f' }] },
        { id: 'someday', spans: [] },
      ],
      tasks: [{ id: '1', modeIds: ['f', 'gone', 'f'] }],
      routines: [{ id: 'r', modeIds: ['s'] }],
    });
    expect(state.modes[1].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(state.modeWeek.map((d) => d.id)).toEqual(['0', '1', '2', '3', '4', '5', '6']);
    expect(state.modeWeek[1]).toEqual({
      id: '1',
      spans: [
        { start: 0, end: 420, modeId: 's' },
        { start: 420, end: 600, modeId: 'f' },
      ],
      updatedAt: 5,
    });
    expect(state.modeDays.map((d) => d.id)).toEqual(['2026-12-24']);
    expect(state.tasks[0].modeIds).toEqual(['f']);
    expect(state.routines[0].modeIds).toEqual(['s']);
  });

  it('only finishes things as planned when they say so', () => {
    const state = normalizeState({
      tasks: [{ id: 'a', asPlanned: true }, { id: 'b', asPlanned: 'yes' }, { id: 'c' }],
      routines: [{ id: 'r', asPlanned: true }, { id: 's' }],
    });
    expect(state.tasks.map((t) => t.asPlanned)).toEqual([true, false, false]);
    expect(state.routines.map((r) => r.asPlanned)).toEqual([true, false]);
  });

  it('reads comments in the order they were written', () => {
    const state = normalizeState({
      tasks: [
        {
          id: '1',
          comments: [
            { id: 'b', text: 'Second', at: 20 },
            { id: 'a', text: ' First ', at: 10 },
            { id: 'c', text: '   ', at: 30 },
            { id: 'd', text: 'No time' },
            { id: 'a', text: 'Again', at: 40 },
          ],
        },
      ],
    });
    expect(state.tasks[0].comments).toEqual([
      { id: 'a', text: 'First', at: 10 },
      { id: 'b', text: 'Second', at: 20 },
    ]);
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
