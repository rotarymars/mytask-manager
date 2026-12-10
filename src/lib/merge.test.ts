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
  repeat: { type: 'daily', interval: 1 },
  startDate: '2026-12-01',
  start: null,
  end: null,
  estimate: null,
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

  it('combines skipped routine days', () => {
    const merged = mergeStates(
      state({ routines: [routine({ skips: ['2026-12-03'], updatedAt: 5 })] }),
      state({ routines: [routine({ skips: ['2026-12-01'], updatedAt: 1 })] }),
    );
    expect(merged.routines[0].skips).toEqual(['2026-12-01', '2026-12-03']);
  });

  it('keeps the running timer from this browser', () => {
    const task = makeTask({ id: 'a' });
    const local = state({ tasks: [task], timer: { taskId: 'a', start: 100 } });
    expect(mergeStates(local, state({ tasks: [task] })).timer).toEqual({ taskId: 'a', start: 100 });
  });
});
