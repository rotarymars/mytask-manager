import { describe, expect, it } from 'vitest';
import type { AppState, Routine } from '../types';
import { makeTask } from '../test/factories';
import { mergeStates } from './merge';
import { emptyState } from './normalize';

const state = (fields: Partial<AppState>): AppState => ({ ...emptyState(), ...fields });

const routine = (fields: Partial<Routine>): Routine => ({
  id: 'gym',
  title: 'Gym',
  notes: '',
  tagIds: [],
  typeId: null,
  modeIds: [],
  repeat: { type: 'daily', interval: 1 },
  startDate: '2026-12-01',
  start: null,
  end: null,
  estimate: null,
  asPlanned: false,
  active: true,
  skips: [],
  createdAt: 0,
  updatedAt: 0,
  ...fields,
});

describe('mergeStates', () => {
  it('keeps things that only one side has', () => {
    const merged = mergeStates(state({ tasks: [makeTask({ id: 'a' })] }), state({ tasks: [makeTask({ id: 'b' })] }));
    expect(merged.tasks.map((t) => t.id).sort()).toEqual(['a', 'b']);
  });

  it('takes the newer edit and keeps tracked time from both', () => {
    const local = makeTask({ id: 'a', title: 'Old', updatedAt: 10, sessions: [{ start: 1, end: 2 }] });
    const incoming = makeTask({
      id: 'a',
      title: 'New',
      updatedAt: 20,
      sessions: [
        { start: 1, end: 2 },
        { start: 5, end: 9 },
      ],
    });
    const [task] = mergeStates(state({ tasks: [local] }), state({ tasks: [incoming] })).tasks;
    expect(task.title).toBe('New');
    expect(task.sessions).toEqual([
      { start: 1, end: 2 },
      { start: 5, end: 9 },
    ]);
    expect(mergeStates(state({ tasks: [incoming] }), state({ tasks: [local] })).tasks[0].title).toBe('New');
  });

  it("doesn't bring back time entries that were removed on one side", () => {
    const kept = { start: 5, end: 9 };
    const removed = { start: 1, end: 2, at: 3 };
    const local = makeTask({ id: 'a', updatedAt: 30, sessions: [kept] });
    const incoming = makeTask({ id: 'a', updatedAt: 20, sessions: [removed, kept] });
    const merged = mergeStates(state({ tasks: [local], deleted: { 'a@1-2': 25 } }), state({ tasks: [incoming] }));
    expect(merged.tasks[0].sessions).toEqual([kept]);
    expect(
      mergeStates(state({ tasks: [incoming] }), state({ tasks: [local], deleted: { 'a@1-2': 25 } })).tasks[0].sessions,
    ).toEqual([kept]);
  });

  it('keeps an entry that was logged again after it was removed', () => {
    const again = { start: 1, end: 2, at: 40 };
    const local = makeTask({ id: 'a', updatedAt: 40, sessions: [again] });
    const incoming = makeTask({ id: 'a', updatedAt: 20, sessions: [{ start: 1, end: 2, at: 3 }] });
    const merged = mergeStates(state({ tasks: [local], deleted: { 'a@1-2': 25 } }), state({ tasks: [incoming] }));
    expect(merged.tasks[0].sessions).toEqual([again]);
  });

  it('keeps comments from both sides unless one was deleted', () => {
    const local = makeTask({ id: 'a', updatedAt: 30, comments: [{ id: 'c1', text: 'Started', at: 10 }] });
    const incoming = makeTask({
      id: 'a',
      updatedAt: 20,
      comments: [
        { id: 'c1', text: 'Started', at: 10 },
        { id: 'c2', text: 'Stuck on 3', at: 15 },
        { id: 'c3', text: 'Typo', at: 16 },
      ],
    });
    const merged = mergeStates(state({ tasks: [local], deleted: { c3: 25 } }), state({ tasks: [incoming] }));
    expect(merged.tasks[0].comments.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('respects deletions unless the item changed afterwards', () => {
    const local = state({ tasks: [makeTask({ id: 'a', updatedAt: 10 }), makeTask({ id: 'b', updatedAt: 50 })] });
    const incoming = state({ deleted: { a: 20, b: 30 } });
    const merged = mergeStates(local, incoming);
    expect(merged.tasks.map((t) => t.id)).toEqual(['b']);
    expect(merged.deleted).toEqual({ a: 20, b: 30 });
  });

  it('removes a deleted tag from tasks on the other side', () => {
    const local = state({
      tags: [{ id: 'w', name: 'writing', color: '#ffe45e', updatedAt: 1 }],
      tasks: [makeTask({ id: 'a', tagIds: ['w'] })],
    });
    const merged = mergeStates(local, state({ deleted: { w: 5 } }));
    expect(merged.tags).toEqual([]);
    expect(merged.tasks[0].tagIds).toEqual([]);
  });

  it('takes the newer name for a type and drops deleted ones', () => {
    const local = state({
      types: [
        { id: 'p', name: 'Problem set', updatedAt: 1 },
        { id: 'r', name: 'Reading', updatedAt: 1 },
      ],
      tasks: [makeTask({ id: 'a', typeId: 'r' })],
    });
    const incoming = state({ types: [{ id: 'p', name: 'Problem sets', updatedAt: 2 }], deleted: { r: 5 } });
    const merged = mergeStates(local, incoming);
    expect(merged.types).toEqual([{ id: 'p', name: 'Problem sets', updatedAt: 2 }]);
    expect(merged.tasks[0].typeId).toBeNull();
  });

  it('keeps the newer version of each painted day and drops deleted modes', () => {
    const paint = (weekday: string, end: number, updatedAt: number) =>
      emptyState().modeWeek.map((d) =>
        d.id === weekday ? { ...d, spans: [{ start: 0, end, modeId: 's' }], updatedAt } : d,
      );
    const local = state({
      modes: [
        { id: 's', name: 'Sleeping', color: '#82cfff', updatedAt: 1 },
        { id: 't', name: 'On the train', color: '#73e6d3', updatedAt: 1 },
      ],
      modeWeek: paint('1', 420, 10),
      modeDays: [{ id: '2026-12-24', spans: [{ start: 0, end: 600, modeId: 't' }], updatedAt: 2 }],
      tasks: [makeTask({ id: 'a', modeIds: ['s', 't'] })],
    });
    const incoming = state({
      modes: [{ id: 's', name: 'Sleeping', color: '#82cfff', updatedAt: 1 }],
      modeWeek: paint('1', 480, 20),
      deleted: { t: 5 },
    });
    const merged = mergeStates(local, incoming);
    expect(merged.modes.map((m) => m.id)).toEqual(['s']);
    expect(merged.modeWeek[1].spans).toEqual([{ start: 0, end: 480, modeId: 's' }]);
    expect(merged.modeDays).toEqual([{ id: '2026-12-24', spans: [], updatedAt: 2 }]);
    expect(merged.tasks[0].modeIds).toEqual(['s']);
  });

  it('lifts out a sub-task whose parent was deleted on the other side', () => {
    const local = state({
      tasks: [makeTask({ id: 'p', updatedAt: 1 }), makeTask({ id: 'c', parentId: 'p', updatedAt: 30 })],
    });
    const merged = mergeStates(local, state({ deleted: { p: 20 } }));
    expect(merged.tasks.map((t) => [t.id, t.parentId])).toEqual([['c', null]]);
  });

  it('combines skipped routine days', () => {
    const merged = mergeStates(
      state({ routines: [routine({ skips: ['2026-12-03'], updatedAt: 5 })] }),
      state({ routines: [routine({ skips: ['2026-12-01'], updatedAt: 1 })] }),
    );
    expect(merged.routines[0].skips).toEqual(['2026-12-01', '2026-12-03']);
  });

  it('keeps the running timers from this browser', () => {
    const tasks = [makeTask({ id: 'a' }), makeTask({ id: 'b' })];
    const timers = [
      { taskId: 'a', start: 100 },
      { taskId: 'b', start: 200 },
    ];
    const incoming = state({ tasks, timers: [{ taskId: 'a', start: 50 }] });
    expect(mergeStates(state({ tasks, timers }), incoming).timers).toEqual(timers);
  });
});
