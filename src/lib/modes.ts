import type { AppState, DateKey, ModeDay, ModeSpan, TimeMode } from '../types';
import { addDays, parseKey } from './dates';

type Painted = Pick<AppState, 'modeWeek' | 'modeDays'>;

export const WEEK_IDS = ['0', '1', '2', '3', '4', '5', '6'];

export const emptyWeek = (): ModeDay[] => WEEK_IDS.map((id) => ({ id, spans: [], updatedAt: 0 }));

export function tidy(spans: ModeSpan[]): ModeSpan[] {
  const out: ModeSpan[] = [];
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    const prev = out.at(-1);
    const start = prev ? Math.max(s.start, prev.end) : s.start;
    if (s.end <= start) continue;
    if (prev && prev.end === start && prev.modeId === s.modeId) prev.end = s.end;
    else out.push({ ...s, start });
  }
  return out;
}

export function paint(spans: ModeSpan[], start: number, end: number, modeId: string | null): ModeSpan[] {
  const kept = spans.flatMap((s) => {
    if (s.end <= start || s.start >= end) return [s];
    const parts: ModeSpan[] = [];
    if (s.start < start) parts.push({ ...s, end: start });
    if (s.end > end) parts.push({ ...s, start: end });
    return parts;
  });
  return tidy(modeId ? [...kept, { start, end, modeId }] : kept);
}

export const sameSpans = (a: ModeSpan[], b: ModeSpan[]) =>
  a.length === b.length && a.every((s, i) => s.start === b[i].start && s.end === b[i].end && s.modeId === b[i].modeId);

export const usualSpans = (state: Painted, date: DateKey) => state.modeWeek[parseKey(date).getDay()]?.spans ?? [];

export function spansOn(state: Painted, date: DateKey): ModeSpan[] {
  return state.modeDays.find((d) => d.id === date)?.spans ?? usualSpans(state, date);
}

export function modeAt(spans: ModeSpan[], minute: number) {
  return spans.find((s) => s.start <= minute && minute < s.end);
}

export function currentMode(state: Painted, date: DateKey, minute: number) {
  const span = modeAt(spansOn(state, date), minute);
  if (!span) return null;
  const next = spansOn(state, addDays(date, 1))[0];
  const carries = span.end === 1440 && next?.start === 0 && next.modeId === span.modeId;
  return { modeId: span.modeId, until: carries ? 1440 + next.end : span.end };
}

export function paintOverrides(
  state: Painted,
  dates: DateKey[],
  start: number,
  end: number,
  modeId: string | null,
  now = Date.now(),
) {
  let modeDays = state.modeDays;
  const removed: DateKey[] = [];
  for (const date of dates) {
    const usual = usualSpans(state, date);
    const current = modeDays.find((d) => d.id === date);
    const spans = paint(current ? current.spans : usual, start, end, modeId);
    if (current && sameSpans(spans, current.spans)) continue;
    if (sameSpans(spans, usual)) {
      if (!current) continue;
      removed.push(date);
      modeDays = modeDays.filter((d) => d.id !== date);
    } else if (current) {
      modeDays = modeDays.map((d) => (d.id === date ? { ...d, spans, updatedAt: now } : d));
    } else {
      modeDays = [...modeDays, { id: date, spans, updatedAt: now }];
    }
  }
  return { modeDays, removed };
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(' ');

export function findMode(modes: TimeMode[], token: string): TimeMode | undefined {
  const t = words(token);
  if (!t) return undefined;
  const exact = modes.find((m) => words(m.name) === t);
  if (exact || t.length < 2) return exact;
  const matches = modes.filter((m) => ` ${words(m.name)}`.includes(` ${t}`));
  return matches.length === 1 ? matches[0] : undefined;
}
