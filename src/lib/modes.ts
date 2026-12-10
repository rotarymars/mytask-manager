import type { ModeDay, ModeSpan } from '../types';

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
