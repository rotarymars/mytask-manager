import type { AppState, DateKey, ModeSpan, Task } from '../types';
import { addDays, byDeadline } from './dates';
import { spansOn } from './modes';
import { tasksForDay } from './routines';
import { plannedLength } from './stats';

export interface Slot {
  date: DateKey;
  start: number;
  end: number;
}

export interface Placement extends Slot {
  id: string;
}

type Range = [number, number];

export const roundUp = (minute: number, step = 5) => Math.ceil(minute / step) * step;

export function fittingTime(spans: ModeSpan[], modeIds: string[]): Range[] {
  const out: Range[] = [];
  for (const s of spans) {
    if (!modeIds.includes(s.modeId)) continue;
    const last = out.at(-1);
    if (last && last[1] === s.start) last[1] = s.end;
    else out.push([s.start, s.end]);
  }
  return out;
}

export function subtract(ranges: Range[], busy: Range[]): Range[] {
  return busy.reduce(
    (acc, [bs, be]) =>
      acc.flatMap(([s, e]): Range[] => {
        if (be <= s || bs >= e) return [[s, e]];
        const parts: Range[] = [];
        if (s < bs) parts.push([s, bs]);
        if (e > be) parts.push([be, e]);
        return parts;
      }),
    ranges,
  );
}

function busyOn(state: AppState, date: DateKey, today: DateKey, skip: Set<string>): Range[] {
  return tasksForDay(state, date, today)
    .filter((t) => !t.done && t.start !== null && t.end !== null && !skip.has(t.id))
    .map((t) => [t.start!, t.end!]);
}

function freeIn(spans: ModeSpan[], modeIds: string[], busy: Range[], from: number): Range[] {
  return subtract(fittingTime(spans, modeIds), busy)
    .map(([s, e]): Range => [Math.max(s, from), e])
    .filter(([s, e]) => e > s);
}

export function findSlots(
  state: AppState,
  task: Pick<Task, 'id' | 'modeIds'>,
  length: number,
  from: { date: DateKey; minute: number },
  today: DateKey,
  days = 14,
  limit = 3,
): Slot[] {
  const slots: Slot[] = [];
  const skip = new Set([task.id]);
  for (let i = 0; i < days && slots.length < limit; i++) {
    const date = addDays(from.date, i);
    const free = freeIn(spansOn(state, date), task.modeIds, busyOn(state, date, today, skip), i ? 0 : from.minute);
    for (const [s, e] of free) {
      if (e - s < length) continue;
      slots.push({ date, start: s, end: s + length });
      if (slots.length === limit) break;
    }
  }
  return slots;
}

export function fitTasks(
  state: AppState,
  tasks: Task[],
  date: DateKey,
  from: number,
  today: DateKey,
  length: (task: Task) => number,
) {
  const busy = busyOn(state, date, today, new Set(tasks.map((t) => t.id)));
  const spans = spansOn(state, date);
  const placed: Placement[] = [];
  const left: Task[] = [];
  for (const task of [...tasks].sort(byDeadline)) {
    const len = length(task);
    const fit = freeIn(spans, task.modeIds, busy, from).find(([s, e]) => e - s >= len);
    if (!fit) {
      left.push(task);
      continue;
    }
    placed.push({ id: task.id, date, start: fit[0], end: fit[0] + len });
    busy.push([fit[0], fit[0] + len]);
  }
  return { placed, left };
}

export function planDay(state: AppState, date: DateKey, today: DateKey, minute: number) {
  const isToday = date === today;
  const pool = [
    ...tasksForDay(state, date, today).filter(
      (t) => !t.done && (t.start === null || (isToday && t.end !== null && t.end <= minute)),
    ),
    ...(isToday ? state.tasks.filter((t) => !t.done && t.date !== null && t.date < today) : []),
  ].filter((t) => !state.timers.some((x) => x.taskId === t.id));
  const ready = pool.filter((t) => t.modeIds.length > 0);
  const { placed, left } = fitTasks(state, ready, date, isToday ? roundUp(minute) : 0, today, (t) =>
    plannedLength(t, state.tasks),
  );
  return { placed, left, unmoded: pool.length - ready.length };
}
