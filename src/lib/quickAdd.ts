import type { DateKey, TimeMode } from '../types';
import { addDays, isDateKey, parseDuration, parseKey, todayKey } from './dates';
import { findMode } from './modes';

export interface QuickAdd {
  title: string;
  tags: string[];
  type: string | null;
  modeIds: string[];
  deadline: DateKey | null;
  estimate: number | null;
  start: number | null;
  end: number | null;
}

const TAG = /^#((?!\d+$)[\p{L}\p{N}_-]+)$/u;
const TYPE = /^\/((?!\d+$)(?![_-]+$)[\p{L}\p{N}_-]+)$/u;
const DURATION = /^~?(\d+(?:\.\d+)?h|\d+h\d+m?|\d+m(?:in)?)$/i;
const RANGE = /^@?(\d{1,2})(?::(\d{2}))?-(\d{1,2})(?::(\d{2}))?$/;
const TIME = /^(?:@(\d{1,2})(?::(\d{2}))?|(\d{1,2}):(\d{2}))$/;
const DUE = /^!(\S+)$/;
const MODE = /^@([\p{L}_][\p{L}\p{N}_-]*)$/u;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function minutes(h: string, m = '0') {
  const value = +h * 60 + +m;
  return +m < 60 && value <= 1440 ? value : null;
}

export function parseDue(word: string, today: DateKey): DateKey | null {
  const w = word.toLowerCase();
  if (w === 'today') return today;
  if (w === 'tomorrow' || w === 'tmr') return addDays(today, 1);
  const weekday = w.length >= 3 ? WEEKDAYS.findIndex((d) => d.startsWith(w)) : -1;
  if (weekday >= 0) return addDays(today, (weekday - parseKey(today).getDay() + 7) % 7 || 7);
  if (isDateKey(w)) return w;
  const m = /^(\d{1,2})[/-](\d{1,2})$/.exec(w);
  if (!m) return null;
  const year = +today.slice(0, 4);
  const key = (y: number) => `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  if (!isDateKey(key(year))) return null;
  return key(year) < today ? key(year + 1) : key(year);
}

export function parseQuickAdd(input: string, today = todayKey(), modes: TimeMode[] = []): QuickAdd {
  const kept: string[] = [];
  const tags: string[] = [];
  const modeIds: string[] = [];
  let type: string | null = null;
  let deadline: DateKey | null = null;
  let estimate: number | null = null;
  let start: number | null = null;
  let end: number | null = null;

  for (const word of input.trim().split(/\s+/)) {
    let m: RegExpExecArray | null;
    if ((m = TAG.exec(word))) {
      if (!tags.some((t) => t.toLowerCase() === m![1].toLowerCase())) tags.push(m[1]);
      continue;
    }
    if ((m = TYPE.exec(word))) {
      type = m[1];
      continue;
    }
    if ((m = MODE.exec(word))) {
      const mode = findMode(modes, m[1]);
      if (mode) {
        if (!modeIds.includes(mode.id)) modeIds.push(mode.id);
        continue;
      }
    }
    if (deadline === null && (m = DUE.exec(word))) {
      const due = parseDue(m[1], today);
      if (due) {
        deadline = due;
        if (['due', 'by'].includes(kept.at(-1)?.toLowerCase() ?? '')) kept.pop();
        continue;
      }
    }
    if (estimate === null && DURATION.test(word)) {
      estimate = parseDuration(word.replace('~', ''));
      continue;
    }
    if (start === null && (m = RANGE.exec(word)) && (word.includes(':') || word.startsWith('@'))) {
      const from = minutes(m[1], m[2]);
      const to = minutes(m[3], m[4]);
      if (from !== null && to !== null && to > from) {
        [start, end] = [from, to];
        if (kept.at(-1)?.toLowerCase() === 'from') kept.pop();
        continue;
      }
    }
    if (start === null && (m = TIME.exec(word))) {
      const at = m[1] ? minutes(m[1], m[2]) : minutes(m[3], m[4]);
      if (at !== null && at < 1440) {
        start = at;
        if (kept.at(-1)?.toLowerCase() === 'at') kept.pop();
        continue;
      }
    }
    kept.push(word);
  }

  const title = kept.join(' ');
  if (!title) {
    return {
      title: input.trim(),
      tags: [],
      type: null,
      modeIds: [],
      deadline: null,
      estimate: null,
      start: null,
      end: null,
    };
  }
  if (start !== null && end === null) end = Math.min(1440, start + (estimate ?? 30));
  return { title, tags, type, modeIds, deadline, estimate, start, end };
}
