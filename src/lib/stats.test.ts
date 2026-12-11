import { describe, expect, it } from 'vitest';
import { finished, makeTask } from '../test/factories';
import {
  completedWithTime,
  describeEstimate,
  summarize,
  trackedBetween,
  trackedByGroup,
  trackedMs,
  typicalMinutes,
} from './stats';

const MIN = 60_000;

describe('completedWithTime', () => {
  it('only counts finished tasks with tracked time', () => {
    const tasks = [
      finished(30),
      finished(10, {}, 100 * MIN),
      makeTask({ done: true, doneAt: 5 }),
      finished(20, { done: false }),
    ];
    expect(completedWithTime(tasks).map((c) => c.minutes)).toEqual([30, 10]);
    expect(completedWithTime(tasks, 500 * MIN).map((c) => c.minutes)).toEqual([30]);
  });
});

describe('summarize', () => {
  it('works out the average, median and range', () => {
    const s = summarize(completedWithTime([finished(10), finished(60), finished(20)]));
    expect(s).toMatchObject({ count: 3, total: 90, avg: 30, median: 20, min: 10, max: 60 });
    expect(summarize(completedWithTime([finished(10), finished(20)])).median).toBe(15);
  });

  it('compares tracked time with estimates', () => {
    const s = summarize(
      completedWithTime([finished(30, { estimate: 20 }), finished(60, { estimate: 40 }), finished(5)]),
    );
    expect(s.estimated).toBe(2);
    expect(s.estimateRatio).toBe(1.5);
  });

  it('leaves tasks finished as planned out of the estimate check', () => {
    const s = summarize(
      completedWithTime([finished(30, { estimate: 20 }), finished(40, { estimate: 40, asPlanned: true })]),
    );
    expect(s.count).toBe(2);
    expect(s.estimated).toBe(1);
    expect(s.estimateRatio).toBe(1.5);
  });

  it('is all zeros with nothing done', () => {
    expect(summarize([])).toMatchObject({ count: 0, avg: 0, median: 0, estimateRatio: null });
  });
});

describe('describeEstimate', () => {
  it('rounds to a percentage', () => {
    expect(describeEstimate(1.5)).toBe('50% over');
    expect(describeEstimate(0.8)).toBe('20% under');
    expect(describeEstimate(1.03)).toBe('on target');
    expect(describeEstimate(null)).toBe('');
  });
});

describe('trackedBetween', () => {
  it('only counts the part of each session inside the range', () => {
    const task = makeTask({ sessions: [{ start: 0, end: 60 * MIN }] });
    expect(trackedBetween([task], 30 * MIN, 120 * MIN)).toBe(30 * MIN);
  });

  it('includes every running timer', () => {
    const a = makeTask();
    const b = makeTask();
    const timers = [
      { taskId: a.id, start: 100 * MIN },
      { taskId: b.id, start: 105 * MIN },
    ];
    expect(trackedBetween([a, b], 0, 200 * MIN, timers, 110 * MIN)).toBe(15 * MIN);
    expect(trackedMs(b, timers, 110 * MIN)).toBe(5 * MIN);
  });
});

describe('trackedByGroup', () => {
  it('adds up the time inside the range for each key', () => {
    const a = makeTask({ tagIds: ['math'], sessions: [{ start: 0, end: 60 * MIN }] });
    const b = makeTask({ tagIds: ['math', 'life'], sessions: [{ start: 100 * MIN, end: 130 * MIN }] });
    const c = makeTask({ tagIds: ['life'], sessions: [{ start: 300 * MIN, end: 310 * MIN }] });
    const totals = trackedByGroup([a, b, c], (t) => t.tagIds, 30 * MIN, 200 * MIN);
    expect(Object.fromEntries(totals)).toEqual({ math: 60 * MIN, life: 30 * MIN });
  });
});

describe('typicalMinutes', () => {
  it('prefers the same routine over the same type', () => {
    const tasks = [
      finished(20, { routineId: 'run', typeId: 'running' }),
      finished(40, { routineId: 'run', typeId: 'running' }),
      finished(90, { typeId: 'running' }),
    ];
    const next = makeTask({ routineId: 'run', typeId: 'running' });
    expect(typicalMinutes(tasks, next)).toMatchObject({ avg: 30, count: 2, source: 'routine' });
  });

  it('falls back to the type and leaves the task itself out', () => {
    const self = finished(500, { typeId: 'essay' });
    const tasks = [self, finished(30, { typeId: 'essay' }), finished(50, { typeId: 'essay' })];
    expect(typicalMinutes(tasks, self)).toMatchObject({ avg: 40, count: 2, source: 'type' });
    expect(typicalMinutes(tasks, makeTask({ typeId: 'poem' }))).toBeNull();
  });

  it('does not average over tags', () => {
    const tasks = [finished(30, { tagIds: ['math'] }), finished(50, { tagIds: ['math'] })];
    expect(typicalMinutes(tasks, makeTask({ tagIds: ['math'] }))).toBeNull();
  });
});
