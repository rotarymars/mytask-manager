import { parseDuration } from './dates';

export interface QuickAdd {
  title: string;
  tags: string[];
  type: string | null;
  estimate: number | null;
  start: number | null;
  end: number | null;
}

const TAG = /^#((?!\d+$)[\p{L}\p{N}_-]+)$/u;
const TYPE = /^\/((?!\d+$)(?![_-]+$)[\p{L}\p{N}_-]+)$/u;
const DURATION = /^~?(\d+(?:\.\d+)?h|\d+h\d+m?|\d+m(?:in)?)$/i;
const RANGE = /^@?(\d{1,2})(?::(\d{2}))?-(\d{1,2})(?::(\d{2}))?$/;
const TIME = /^(?:@(\d{1,2})(?::(\d{2}))?|(\d{1,2}):(\d{2}))$/;

function minutes(h: string, m = '0') {
  const value = +h * 60 + +m;
  return +m < 60 && value <= 1440 ? value : null;
}

export function parseQuickAdd(input: string): QuickAdd {
  const kept: string[] = [];
  const tags: string[] = [];
  let type: string | null = null;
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
  if (!title) return { title: input.trim(), tags: [], type: null, estimate: null, start: null, end: null };
  if (start !== null && end === null) end = Math.min(1440, start + (estimate ?? 30));
  return { title, tags, type, estimate, start, end };
}
