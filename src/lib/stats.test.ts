import { describe, expect, it } from 'vitest';
import { finished, makeTask } from '../test/factories';
import { completedWithTime, describeEstimate, summarize, trackedBetween, typicalMinutes } from './stats';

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

  it('includes a running timer', () => {
    const task = makeTask();
    const timer = { taskId: task.id, start: 100 * MIN };
    expect(trackedBetween([task], 0, 200 * MIN, timer, 110 * MIN)).toBe(10 * MIN);
  });
});

describe('typicalMinutes', () => {
  it('prefers the same routine over a shared tag', () => {
    const tasks = [
      finished(20, { routineId: 'run', tagIds: ['health'] }),
      finished(40, { routineId: 'run', tagIds: ['health'] }),
      finished(90, { tagIds: ['health'] }),
    ];
    const next = makeTask({ routineId: 'run', tagIds: ['health'] });
    expect(typicalMinutes(tasks, next)).toMatchObject({ avg: 30, count: 2, source: 'routine' });
  });

  it('falls back to the first tag with history and leaves the task itself out', () => {
    const self = finished(500, { tagIds: ['writing'] });
    const tasks = [self, finished(30, { tagIds: ['writing'] }), finished(50, { tagIds: ['writing'] })];
    expect(typicalMinutes(tasks, { ...self, tagIds: ['new', 'writing'] })).toMatchObject({
      avg: 40,
      source: 'tag',
      tagId: 'writing',
    });
    expect(typicalMinutes(tasks, makeTask({ tagIds: ['new'] }))).toBeNull();
  });
});
