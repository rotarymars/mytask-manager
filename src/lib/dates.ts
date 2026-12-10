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
