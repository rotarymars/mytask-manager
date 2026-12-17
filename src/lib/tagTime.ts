import type { DateKey, Task, Timer } from '../types';
import { addDays, parseKey, startOfWeek, toKey } from './dates';

export type PeriodKind = 'day' | 'week' | 'month' | 'all';

export interface Period {
  kind: PeriodKind;
  /** First day of the period, or null for all time. */
  first: DateKey | null;
  /** Last day of the period (inclusive), or null for all time. */
  last: DateKey | null;
  from: number;
  to: number;
}

export function periodOf(kind: PeriodKind, day: DateKey, weekStart = 1): Period {
  if (kind === 'all') return { kind, first: null, last: null, from: 0, to: Infinity };
  let first: DateKey;
  let next: DateKey;
  if (kind === 'day') {
    first = day;
    next = addDays(day, 1);
  } else if (kind === 'week') {
    first = startOfWeek(day, weekStart);
    next = addDays(first, 7);
  } else {
    const d = parseKey(day);
    first = toKey(new Date(d.getFullYear(), d.getMonth(), 1));
    next = toKey(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }
  return { kind, first, last: addDays(next, -1), from: parseKey(first).getTime(), to: parseKey(next).getTime() };
}

/** A day inside the period `steps` periods before or after the one holding `day`. */
export function shiftPeriod(kind: PeriodKind, day: DateKey, steps: number): DateKey {
  if (kind === 'day') return addDays(day, steps);
  if (kind === 'week') return addDays(day, steps * 7);
  if (kind === 'month') {
    const d = parseKey(day);
    return toKey(new Date(d.getFullYear(), d.getMonth() + steps, 1));
  }
  return day;
}

export interface TagTimeRow {
  /** null collects the tasks without a tag. */
  tagId: string | null;
  ms: number;
  /** Tasks with time in the period. */
  tasks: number;
  sessions: number;
  /** Tasks finished in the period. */
  done: number;
}

export interface TagTime {
  rows: TagTimeRow[];
  /** Time in the period, each task counted once however many tags it has. */
  total: number;
  tasks: number;
  sessions: number;
  done: number;
  /** Tasks with time in the period that count toward more than one tag. */
  multiTagged: number;
  /** Whether a running timer adds to the numbers. */
  running: boolean;
}

/**
 * Time tracked in [from, to) for each tag. Sessions are clipped to the period, and running timers count up to
 * `now`. A task with several tags counts in full toward each of them, so the rows can add up to more than `total`.
 * Tags that no longer exist are ignored; a task left with none goes under the `null` row.
 */
export function timeByTag(
  tasks: Task[],
  tagIds: Iterable<string>,
  from: number,
  to: number,
  timers: Timer[] = [],
  now = Date.now(),
): TagTime {
  const known = new Set(tagIds);
  const rows = new Map<string | null, TagTimeRow>();
  const result: TagTime = { rows: [], total: 0, tasks: 0, sessions: 0, done: 0, multiTagged: 0, running: false };
  const clip = (start: number, end: number) => Math.max(0, Math.min(end, to) - Math.max(start, from));

  for (const task of tasks) {
    let ms = 0;
    let sessions = 0;
    for (const s of task.sessions) {
      const part = clip(s.start, s.end);
      if (part > 0) {
        ms += part;
        sessions += 1;
      }
    }
    for (const t of timers) {
      if (t.taskId !== task.id) continue;
      const part = clip(t.start, now);
      if (part > 0) {
        ms += part;
        sessions += 1;
        result.running = true;
      }
    }
    const done = task.done && task.doneAt !== null && task.doneAt >= from && task.doneAt < to;
    if (ms === 0 && !done) continue;

    const keys: (string | null)[] = [...new Set(task.tagIds.filter((id) => known.has(id)))];
    if (keys.length === 0) keys.push(null);
    for (const key of keys) {
      let row = rows.get(key);
      if (!row) rows.set(key, (row = { tagId: key, ms: 0, tasks: 0, sessions: 0, done: 0 }));
      row.ms += ms;
      row.sessions += sessions;
      if (ms > 0) row.tasks += 1;
      if (done) row.done += 1;
    }
    result.total += ms;
    result.sessions += sessions;
    if (ms > 0) result.tasks += 1;
    if (done) result.done += 1;
    if (ms > 0 && keys.length > 1) result.multiTagged += 1;
  }

  result.rows = [...rows.values()].sort((a, b) => b.ms - a.ms || b.done - a.done);
  return result;
}
