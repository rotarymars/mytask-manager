import { describe, expect, it } from 'vitest';
import { makeTask } from '../test/factories';
import { emptyState } from './normalize';
import { describePlan, plannedSession, removedSessions, stopTimers } from './timers';

const MIN = 60_000;

describe('stopTimers', () => {
  const state = {
    ...emptyState(),
    tasks: [makeTask({ id: 'a' }), makeTask({ id: 'b' }), makeTask({ id: 'c' })],
    timers: [
      { taskId: 'a', start: 0 },
      { taskId: 'b', start: 5 * MIN },
      { taskId: 'c', start: 30 * MIN - 5000 },
    ],
  };

  it('stops only the timers asked for and keeps the rest running', () => {
    const next = stopTimers(state, (id) => id === 'a', 30 * MIN);
    expect(next.timers.map((t) => t.taskId)).toEqual(['b', 'c']);
    expect(next.tasks[0].sessions).toEqual([{ start: 0, end: 30 * MIN }]);
    expect(next.tasks[1].sessions).toEqual([]);
  });

  it('drops runs too short to count', () => {
    const next = stopTimers(state, () => true, 30 * MIN);
    expect(next.timers).toEqual([]);
    expect(next.tasks.map((t) => t.sessions.length)).toEqual([1, 1, 0]);
  });

  it('leaves the state alone when nothing was running', () => {
    expect(stopTimers(state, (id) => id === 'z', 30 * MIN)).toBe(state);
  });
});

describe('plannedSession', () => {
  const at = new Date(2026, 11, 11, 18, 0).getTime();

  it('uses the reserved time on the day it was planned for', () => {
    const task = makeTask({ date: '2026-12-11', start: 9 * 60, end: 10 * 60 + 30, estimate: 60 });
    expect(plannedSession(task, at)).toEqual({
      start: new Date(2026, 11, 11, 9, 0).getTime(),
      end: new Date(2026, 11, 11, 10, 30).getTime(),
      at,
    });
  });

  it('falls back to the estimate, ending when the task is checked off', () => {
    expect(plannedSession(makeTask({ estimate: 45 }), at)).toEqual({ start: at - 45 * MIN, end: at, at });
  });

  it('says what it would log', () => {
    expect(describePlan({ start: 540, end: 630, estimate: 60 })).toBe('09:00–10:30');
    expect(describePlan({ start: null, end: null, estimate: 45 })).toBe('45m');
    expect(describePlan({ start: null, end: null, estimate: null })).toBeNull();
  });

  it('has nothing to log without a reserved time or an estimate', () => {
    expect(plannedSession(makeTask(), at)).toBeNull();
    expect(plannedSession(makeTask({ estimate: 0 }), at)).toBeNull();
  });
});

describe('removedSessions', () => {
  it('names the time entries that are gone from a task', () => {
    const before = [
      makeTask({
        id: 'a',
        sessions: [
          { start: 1, end: 2 },
          { start: 5, end: 9 },
        ],
      }),
      makeTask({ id: 'b', sessions: [{ start: 3, end: 4 }] }),
    ];
    const after = [{ ...before[0], sessions: [{ start: 5, end: 9, at: 20 }] }, before[1]];
    expect(removedSessions(before, after)).toEqual(['a@1-2']);
    expect(removedSessions(before, before)).toEqual([]);
  });
});
