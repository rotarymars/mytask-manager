import type { DateKey } from '../types';

export const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): DateKey {
  return toKey(new Date());
}

export function parseKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const weekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' });
const dateYearFmt = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export function formatWeekday(key: DateKey) {
  return weekdayFmt.format(parseKey(key));
}

export function formatDate(key: DateKey) {
  const d = parseKey(key);
  return d.getFullYear() === new Date().getFullYear() ? dateFmt.format(d) : dateYearFmt.format(d);
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;
  let m: RegExpExecArray | null;
  if ((m = /^(\d+)(?:m|min)?$/.exec(s))) return +m[1];
  if ((m = /^(\d+(?:\.\d+)?)h$/.exec(s))) return Math.round(+m[1] * 60);
  if ((m = /^(\d+)h(\d+)m?$/.exec(s))) return +m[1] * 60 + +m[2];
  if ((m = /^(\d+):(\d{2})$/.exec(s))) return +m[1] * 60 + +m[2];
  return null;
}

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatTracked(ms: number): string {
  if (ms <= 0) return '0m';
  if (ms < 60_000) return '<1m';
  return formatDuration(ms / 60_000);
}

export function formatClockTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatClock(minutes: number): string {
  const m = Math.round(minutes);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function parseClock(input: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(input.trim());
  if (!m) return null;
  const h = +m[1];
  const min = +m[2];
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function daysBetween(from: DateKey, to: DateKey) {
  return Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);
}

export function formatAgo(ts: number) {
  const days = daysBetween(toKey(new Date(ts)), todayKey());
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

export function isDateKey(value: unknown): value is DateKey {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toKey(parseKey(value)) === value;
}

const shortFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function formatShort(key: DateKey) {
  return shortFmt.format(parseKey(key));
}

export function formatDayAt(ts: number, today = todayKey()) {
  const day = toKey(new Date(ts));
  const label = day === today ? 'today' : day === addDays(today, -1) ? 'yesterday' : formatShort(day);
  return `${label} at ${formatClockTime(ts)}`;
}

const weekdayShortFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

export function formatDue(key: DateKey, today: DateKey) {
  const days = daysBetween(today, key);
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days === -1) return 'Due yesterday';
  if (days > 1 && days < 7) return `Due ${weekdayShortFmt.format(parseKey(key))}`;
  return `Due ${formatShort(key)}`;
}

export function byDeadline(a: { deadline: DateKey | null }, b: { deadline: DateKey | null }) {
  return (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
}

export function atMinute(key: DateKey, minute: number) {
  const d = parseKey(key);
  d.setMinutes(minute);
  return d.getTime();
}

export function dayBounds(key: DateKey): [number, number] {
  const start = parseKey(key);
  const end = parseKey(addDays(key, 1));
  return [start.getTime(), end.getTime()];
}

export function startOfWeek(key: DateKey, weekStart = 1): DateKey {
  return addDays(key, -((parseKey(key).getDay() - weekStart + 7) % 7));
}
