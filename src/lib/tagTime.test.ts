import { describe, expect, it } from 'vitest';
import { makeTask } from '../test/factories';
import { periodOf, shiftPeriod, timeByTag } from './tagTime';
import { parseKey } from './dates';

const MIN = 60_000;
const TAGS = ['math', 'life', 'piano'];

describe('timeByTag', () => {
  it('counts a task with several tags toward each of them but once in the total', () => {
    const a = makeTask({ tagIds: ['math'], sessions: [{ start: 0, end: 60 * MIN }] });
    const b = makeTask({ tagIds: ['math', 'life'], sessions: [{ start: 100 * MIN, end: 130 * MIN }] });
    const r = timeByTag([a, b], TAGS, 0, 1000 * MIN);
    expect(r.rows.map((row) => [row.tagId, row.ms / MIN, row.tasks])).toEqual([
      ['math', 90, 2],
      ['life', 30, 1],
    ]);
    expect(r.total).toBe(90 * MIN);
    expect(r.tasks).toBe(2);
    expect(r.multiTagged).toBe(1);
  });

  it('puts tasks without a tag, or only with deleted tags, under null', () => {
    const plain = makeTask({ sessions: [{ start: 0, end: 20 * MIN }] });
    const gone = makeTask({ tagIds: ['deleted'], sessions: [{ start: 30 * MIN, end: 40 * MIN }] });
    const mixed = makeTask({ tagIds: ['deleted', 'piano'], sessions: [{ start: 50 * MIN, end: 55 * MIN }] });
    const r = timeByTag([plain, gone, mixed], TAGS, 0, 1000 * MIN);
    expect(r.rows.map((row) => [row.tagId, row.ms / MIN, row.tasks])).toEqual([
      [null, 30, 2],
      ['piano', 5, 1],
    ]);
    expect(r.multiTagged).toBe(0);
  });

  it('clips sessions that cross the edges of the period', () => {
    const task = makeTask({
      tagIds: ['math'],
      sessions: [
        { start: 0, end: 60 * MIN },
        { start: 90 * MIN, end: 150 * MIN },
        { start: 200 * MIN, end: 210 * MIN },
      ],
    });
    const r = timeByTag([task], TAGS, 30 * MIN, 120 * MIN);
    expect(r.total).toBe(60 * MIN);
    expect(r.rows[0]).toMatchObject({ tagId: 'math', ms: 60 * MIN, sessions: 2, tasks: 1 });
  });

  it('counts running timers up to now, clipped to the period', () => {
    const task = makeTask({ tagIds: ['life'], sessions: [{ start: 0, end: 10 * MIN }] });
    const other = makeTask({ tagIds: ['math'] });
    const timers = [{ taskId: task.id, start: 100 * MIN }];
    const r = timeByTag([task, other], TAGS, 0, 1000 * MIN, timers, 125 * MIN);
    expect(r.rows).toEqual([{ tagId: 'life', ms: 35 * MIN, tasks: 1, sessions: 2, done: 0 }]);
    expect(r.running).toBe(true);
    expect(timeByTag([task], TAGS, 0, 110 * MIN, timers, 125 * MIN).total).toBe(20 * MIN);
    expect(timeByTag([task], TAGS, 0, 50 * MIN, timers, 125 * MIN).running).toBe(false);
  });

  it('leaves out timers when none are passed', () => {
    const task = makeTask({ tagIds: ['life'] });
    expect(timeByTag([task], TAGS, 0, 1000 * MIN).rows).toEqual([]);
  });

  it('lists tasks finished in the period even without time', () => {
    const done = makeTask({ tagIds: ['piano'], done: true, doneAt: 50 * MIN });
    const before = makeTask({ tagIds: ['piano'], done: true, doneAt: 5 * MIN });
    const r = timeByTag([done, before], TAGS, 10 * MIN, 100 * MIN);
    expect(r.rows).toEqual([{ tagId: 'piano', ms: 0, tasks: 0, sessions: 0, done: 1 }]);
    expect(r.done).toBe(1);
    expect(r.tasks).toBe(0);
  });

  it('sorts by time, then by tasks done', () => {
    const tasks = [
      makeTask({ tagIds: ['life'], done: true, doneAt: 1 }),
      makeTask({ tagIds: ['math'], sessions: [{ start: 0, end: 5 * MIN }] }),
      makeTask({ tagIds: ['piano'], sessions: [{ start: 0, end: 50 * MIN }] }),
    ];
    expect(timeByTag(tasks, TAGS, 0, 1000 * MIN).rows.map((r) => r.tagId)).toEqual(['piano', 'math', 'life']);
  });
});

describe('periodOf', () => {
  it('covers one local day', () => {
    const p = periodOf('day', '2026-12-18');
    expect(p).toMatchObject({ first: '2026-12-18', last: '2026-12-18' });
    expect(p.from).toBe(parseKey('2026-12-18').getTime());
    expect(p.to).toBe(parseKey('2026-12-19').getTime());
  });

  it('runs a week from the chosen first day', () => {
    expect(periodOf('week', '2026-12-18')).toMatchObject({ first: '2026-12-14', last: '2026-12-20' });
    expect(periodOf('week', '2026-12-20')).toMatchObject({ first: '2026-12-14', last: '2026-12-20' });
    expect(periodOf('week', '2026-12-18', 0)).toMatchObject({ first: '2026-12-13', last: '2026-12-19' });
  });

  it('runs a month to its last day', () => {
    expect(periodOf('month', '2026-12-18')).toMatchObject({ first: '2026-12-01', last: '2026-12-31' });
    expect(periodOf('month', '2028-02-10')).toMatchObject({ first: '2028-02-01', last: '2028-02-29' });
    expect(periodOf('month', '2026-12-18').to).toBe(parseKey('2027-01-01').getTime());
  });

  it('has no edges for all time', () => {
    expect(periodOf('all', '2026-12-18')).toMatchObject({ first: null, from: 0, to: Infinity });
  });
});

describe('shiftPeriod', () => {
  it('steps by days, weeks and months', () => {
    expect(shiftPeriod('day', '2026-12-18', -1)).toBe('2026-12-17');
    expect(shiftPeriod('week', '2026-12-18', 1)).toBe('2026-12-25');
    expect(shiftPeriod('month', '2026-12-31', 2)).toBe('2027-02-01');
    expect(shiftPeriod('month', '2026-03-31', -1)).toBe('2026-02-01');
  });
});
