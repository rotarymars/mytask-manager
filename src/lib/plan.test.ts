import { describe, expect, it } from 'vitest';
import type { AppState, ModeSpan, Task } from '../types';
import { makeTask } from '../test/factories';
import { emptyState } from './normalize';
import { findSlots, fitTasks, fittingTime, planDay, subtract } from './plan';

const span = (start: number, end: number, modeId: string): ModeSpan => ({ start, end, modeId });

function stateWith(week: Record<number, ModeSpan[]>, tasks: Task[] = []): AppState {
  const s = emptyState();
  return { ...s, tasks, modeWeek: s.modeWeek.map((d, i) => (week[i] ? { ...d, spans: week[i] } : d)) };
}

const thu = '2026-12-10';
const evenings = [span(420, 480, 't'), span(1020, 1380, 'f')];
const week = { 4: evenings, 5: evenings };

describe('fittingTime', () => {
  it('joins neighbouring spans that fit and skips the rest', () => {
    const day = [
      span(0, 420, 's'),
      span(420, 480, 't'),
      span(480, 960, 'd'),
      span(960, 1020, 't'),
      span(1020, 1380, 'f'),
    ];
    expect(fittingTime(day, ['t', 'f'])).toEqual([
      [420, 480],
      [960, 1380],
    ]);
  });
});

describe('subtract', () => {
  it('cuts busy time out of free time', () => {
    expect(
      subtract(
        [[600, 900]],
        [
          [650, 700],
          [880, 1000],
        ],
      ),
    ).toEqual([
      [600, 650],
      [700, 880],
    ]);
  });
});

describe('findSlots', () => {
  it('offers the next free times in modes the task fits', () => {
    const state = stateWith(week, [makeTask({ date: thu, start: 1020, end: 1080 })]);
    expect(findSlots(state, { id: 'x', modeIds: ['f'] }, 45, { date: thu, minute: 600 }, thu)).toEqual([
      { date: thu, start: 1080, end: 1125 },
      { date: '2026-12-11', start: 1020, end: 1065 },
      { date: '2026-12-17', start: 1020, end: 1065 },
    ]);
  });

  it('starts no earlier than asked and skips time that is too short', () => {
    const state = stateWith(week);
    expect(findSlots(state, { id: 'x', modeIds: ['t', 'f'] }, 90, { date: thu, minute: 1300 }, thu, 2)).toEqual([
      { date: '2026-12-11', start: 1020, end: 1110 },
    ]);
  });

  it("doesn't count the task's own reservation as busy", () => {
    const own = makeTask({ id: 'me', date: thu, start: 1020, end: 1065, modeIds: ['f'] });
    expect(findSlots(stateWith(week, [own]), own, 45, { date: thu, minute: 0 }, thu, 1)[0]).toEqual({
      date: thu,
      start: 1020,
      end: 1065,
    });
  });
});

describe('fitTasks', () => {
  it('fills free time one task after another, earliest deadline first', () => {
    const a = makeTask({ id: 'a', modeIds: ['f'], estimate: 60 });
    const b = makeTask({ id: 'b', modeIds: ['f'], estimate: 30, deadline: '2026-12-11' });
    const c = makeTask({ id: 'c', modeIds: ['t'], estimate: 120 });
    const state = stateWith(week, [makeTask({ date: thu, start: 1020, end: 1050 })]);
    const { placed, left } = fitTasks(state, [a, b, c], thu, 0, thu, (t) => t.estimate ?? 30);
    expect(placed).toEqual([
      { id: 'b', date: thu, start: 1050, end: 1080 },
      { id: 'a', date: thu, start: 1080, end: 1140 },
    ]);
    expect(left.map((t) => t.id)).toEqual(['c']);
  });

  it('moves a missed task later instead of keeping its old time busy', () => {
    const missed = makeTask({ id: 'm', date: thu, start: 420, end: 480, modeIds: ['t', 'f'] });
    const state = stateWith(week, [missed]);
    expect(fitTasks(state, [missed], thu, 500, thu, () => 60).placed).toEqual([
      { id: 'm', date: thu, start: 1020, end: 1080 },
    ]);
  });
});

describe('planDay', () => {
  it('fits tasks that have no time yet and leaves the rest alone', () => {
    const fits = makeTask({ id: 'fits', date: thu, modeIds: ['f'], estimate: 60 });
    const bare = makeTask({ id: 'bare', date: thu });
    const fixed = makeTask({ id: 'fixed', date: thu, start: 1020, end: 1080, modeIds: ['f'] });
    expect(planDay(stateWith(week, [fits, bare, fixed]), thu, '2026-12-09', 0)).toEqual({
      placed: [{ id: 'fits', date: thu, start: 1080, end: 1140 }],
      left: [],
      unmoded: 1,
    });
  });

  it('on today it also brings in overdue and missed tasks, after now', () => {
    const late = makeTask({ id: 'late', date: '2026-12-08', modeIds: ['f'], estimate: 30 });
    const missed = makeTask({ id: 'missed', date: thu, start: 420, end: 480, modeIds: ['t', 'f'] });
    const running = makeTask({ id: 'run', date: thu, modeIds: ['f'] });
    const state = { ...stateWith(week, [late, missed, running]), timers: [{ taskId: 'run', start: 0 }] };
    expect(planDay(state, thu, thu, 1003)).toEqual({
      placed: [
        { id: 'missed', date: thu, start: 1020, end: 1080 },
        { id: 'late', date: thu, start: 1080, end: 1110 },
      ],
      left: [],
      unmoded: 0,
    });
  });
});
