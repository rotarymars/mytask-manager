import type { AppState, DateKey, Repeat, Routine, Task } from '../types';
import { addDays, parseKey } from './dates';

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function daysBetween(a: DateKey, b: DateKey) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function occursOn(r: Pick<Routine, 'repeat' | 'startDate'>, date: DateKey): boolean {
  if (date < r.startDate) return false;
  const rep = r.repeat;
  const d = parseKey(date);
  switch (rep.type) {
    case 'daily':
      return daysBetween(r.startDate, date) % rep.interval === 0;
    case 'weekly': {
      if (!rep.days.includes(d.getDay())) return false;
      if (rep.interval <= 1) return true;
      const monday = (key: DateKey) => addDays(key, -((parseKey(key).getDay() + 6) % 7));
      const weeks = Math.round(daysBetween(monday(r.startDate), monday(date)) / 7);
      return weeks % rep.interval === 0;
    }
    case 'monthly': {
      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(rep.day, lastDay);
    }
  }
}

export function nextOccurrence(r: Routine, from: DateKey): DateKey | null {
  let date = from < r.startDate ? r.startDate : from;
  for (let i = 0; i < 800; i++) {
    if (occursOn(r, date) && !r.skips.includes(date)) return date;
    date = addDays(date, 1);
  }
  return null;
}

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${s}`;
}

export function describeRepeat(rep: Repeat, weekStart = 1): string {
  switch (rep.type) {
    case 'daily':
      return rep.interval === 1 ? 'Every day' : `Every ${rep.interval} days`;
    case 'weekly': {
      const days = [...rep.days].sort((a, b) => ((a - weekStart + 7) % 7) - ((b - weekStart + 7) % 7));
      const key = [...rep.days].sort().join('');
      let what = days.map((d) => WEEKDAYS[d]).join(', ');
      if (key === '12345') what = 'weekdays';
      else if (key === '06') what = 'weekends';
      else if (key === '0123456') what = 'every day';
      if (rep.interval > 1) return `Every ${rep.interval} weeks on ${what}`;
      return what === 'every day'
        ? 'Every day'
        : what === 'weekdays' || what === 'weekends'
          ? cap(what)
          : `Every ${what}`;
    }
    case 'monthly':
      return `Monthly on the ${ordinal(rep.day)}`;
  }
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export const occurrenceId = (routineId: string, date: DateKey) => `${routineId}~${date}`;

export function parseOccurrenceId(id: string): { routineId: string; date: DateKey } | null {
  const m = /^(.+)~(\d{4}-\d{2}-\d{2})$/.exec(id);
  return m ? { routineId: m[1], date: m[2] } : null;
}

export function makeOccurrence(r: Routine, date: DateKey): Task {
  return {
    id: occurrenceId(r.id, date),
    title: r.title,
    notes: r.notes,
    tagIds: [...r.tagIds],
    date,
    start: r.start,
    end: r.end,
    estimate: r.estimate,
    done: false,
    doneAt: null,
    sessions: [],
    routineId: r.id,
    routineDate: date,
    createdAt: r.createdAt,
    updatedAt: Date.now(),
  };
}

export function tasksForDay(state: AppState, date: DateKey, today: DateKey): Task[] {
  const real = state.tasks.filter((t) => t.date === date);
  if (date < today) return real;
  const taken = new Set(state.tasks.filter((t) => t.routineDate === date).map((t) => t.routineId));
  const virtual = state.routines
    .filter((r) => r.active && !taken.has(r.id) && !r.skips.includes(date) && occursOn(r, date))
    .map((r) => ({ ...makeOccurrence(r, date), virtual: true }));
  return [...real, ...virtual];
}

export function findTask(state: AppState, id: string): Task | undefined {
  const real = state.tasks.find((t) => t.id === id);
  if (real) return real;
  const occ = parseOccurrenceId(id);
  const routine = occ && state.routines.find((r) => r.id === occ.routineId);
  return routine ? { ...makeOccurrence(routine, occ.date), virtual: true } : undefined;
}
