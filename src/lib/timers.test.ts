import { describe, expect, it } from 'vitest';
import { makeTask } from '../test/factories';
import { emptyState } from './normalize';
import { stopTimers } from './timers';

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
