import { describe, expect, it } from 'vitest';
import type { AppState, Repeat, Routine, Task } from '../types';
import { addDays } from './dates';
import { emptyState } from './normalize';
import { describeRepeat, nextOccurrence, occurrenceId, occursOn, parseOccurrenceId, tasksForDay } from './routines';

function routine(repeat: Repeat, extra: Partial<Routine> = {}): Routine {
  return {
    id: 'gym',
    title: 'Gym',
    notes: '',
    tagIds: [],
    typeId: null,
    modeIds: [],
    repeat,
    startDate: '2026-12-01',
    start: null,
    end: null,
    estimate: null,
    asPlanned: false,
    active: true,
    skips: [],
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  };
}

function days(r: Routine, from: string, count: number) {
  return Array.from({ length: count }, (_, i) => addDays(from, i)).filter((d) => occursOn(r, d));
}

describe('occursOn', () => {
  it('counts daily intervals from the start date', () => {
    const r = routine({ type: 'daily', interval: 3 });
    expect(days(r, '2026-11-28', 10)).toEqual(['2026-12-01', '2026-12-04', '2026-12-07']);
  });

  it('picks the chosen weekdays', () => {
    const r = routine({ type: 'weekly', interval: 1, days: [1, 3] });
    expect(days(r, '2026-11-30', 14)).toEqual(['2026-12-02', '2026-12-07', '2026-12-09']);
  });

  it('skips weeks in between', () => {
    const r = routine({ type: 'weekly', interval: 2, days: [1] });
    expect(days(r, '2026-11-30', 35)).toEqual(['2026-12-14', '2026-12-28']);
  });

  it('falls back to the last day in short months', () => {
    const r = routine({ type: 'monthly', day: 31 });
    expect(occursOn(r, '2027-01-31')).toBe(true);
    expect(occursOn(r, '2027-02-28')).toBe(true);
    expect(occursOn(r, '2027-02-27')).toBe(false);
    expect(occursOn(r, '2027-04-30')).toBe(true);
    expect(occursOn(r, '2028-02-28')).toBe(false);
    expect(occursOn(r, '2028-02-29')).toBe(true);
  });
});

describe('nextOccurrence', () => {
  it('starts at the start date and passes over skipped days', () => {
    const r = routine({ type: 'daily', interval: 1 }, { skips: ['2026-12-10'] });
    expect(nextOccurrence(r, '2026-11-01')).toBe('2026-12-01');
    expect(nextOccurrence(r, '2026-12-10')).toBe('2026-12-11');
  });
});

describe('describeRepeat', () => {
  it.each<[Repeat, string]>([
    [{ type: 'daily', interval: 1 }, 'Every day'],
    [{ type: 'daily', interval: 2 }, 'Every 2 days'],
    [{ type: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] }, 'Weekdays'],
    [{ type: 'weekly', interval: 1, days: [0, 6] }, 'Weekends'],
    [{ type: 'weekly', interval: 1, days: [3, 1] }, 'Every Mon, Wed'],
    [{ type: 'weekly', interval: 2, days: [5] }, 'Every 2 weeks on Fri'],
    [{ type: 'monthly', day: 1 }, 'Monthly on the 1st'],
    [{ type: 'monthly', day: 12 }, 'Monthly on the 12th'],
    [{ type: 'monthly', day: 23 }, 'Monthly on the 23rd'],
  ])('%j', (repeat, text) => {
    expect(describeRepeat(repeat)).toBe(text);
  });
});

describe('occurrence ids', () => {
  it('round-trips', () => {
    expect(parseOccurrenceId(occurrenceId('gym', '2026-12-10'))).toEqual({ routineId: 'gym', date: '2026-12-10' });
    expect(parseOccurrenceId('mxh4jz5dktfday')).toBeNull();
  });
});

describe('tasksForDay', () => {
  const today = '2026-12-10';
  const withRoutine = (r: Routine, tasks: Task[] = []): AppState => ({ ...emptyState(), routines: [r], tasks });

  it('shows routines as unsaved tasks from today on', () => {
    const state = withRoutine(routine({ type: 'daily', interval: 1 }));
    const [task] = tasksForDay(state, today, today);
    expect(task).toMatchObject({ id: 'gym~2026-12-10', title: 'Gym', virtual: true });
    expect(tasksForDay(state, '2026-12-09', today)).toEqual([]);
  });

  it("passes the routine's settings on to each day", () => {
    const r = routine({ type: 'daily', interval: 1 }, { start: 540, end: 630, asPlanned: true });
    expect(tasksForDay(withRoutine(r), today, today)[0]).toMatchObject({
      date: today,
      start: 540,
      end: 630,
      asPlanned: true,
    });
  });

  it('leaves out skipped days and paused routines', () => {
    expect(tasksForDay(withRoutine(routine({ type: 'daily', interval: 1 }, { skips: [today] })), today, today)).toEqual(
      [],
    );
    expect(tasksForDay(withRoutine(routine({ type: 'daily', interval: 1 }, { active: false })), today, today)).toEqual(
      [],
    );
  });

  it("doesn't repeat an occurrence that was saved and moved to another day", () => {
    const r = routine({ type: 'daily', interval: 1 });
    const moved = { ...tasksForDay(withRoutine(r), '2026-12-11', today)[0], virtual: undefined, date: '2026-12-12' };
    const state = withRoutine(r, [moved]);
    expect(tasksForDay(state, '2026-12-11', today)).toEqual([]);
    expect(tasksForDay(state, '2026-12-12', today).map((t) => t.id)).toEqual(['gym~2026-12-11', 'gym~2026-12-12']);
  });
});
