import type { AppState, Routine, Task } from '../types';

const foldChar = (ch: string) => ch.normalize('NFKD').replace(/[̀-ͯ]/g, '').normalize('NFC').toLowerCase();

function foldMap(text: string) {
  let folded = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let i = 0;
  for (const ch of text) {
    const f = foldChar(ch);
    for (let k = 0; k < f.length; k++) {
      starts.push(i);
      ends.push(i + ch.length);
    }
    folded += f;
    i += ch.length;
  }
  return { folded, starts, ends };
}

export const fold = (text: string) => foldMap(text).folded;

const slug = (text: string) =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join('-');

export interface Query {
  words: string[];
  tags: string[];
  types: string[];
  modes: string[];
  done: boolean | null;
}

const TAG = /^#((?!\d+$)[\p{L}\p{N}_-]+)$/u;
const TYPE = /^\/((?!\d+$)(?![_-]+$)[\p{L}\p{N}_-]+)$/u;
const MODE = /^@([\p{L}_][\p{L}\p{N}_-]*)$/u;

export function parseQuery(input: string): Query {
  const q: Query = { words: [], tags: [], types: [], modes: [], done: null };
  for (const word of input.trim().split(/\s+/).filter(Boolean)) {
    let m: RegExpExecArray | null;
    const lower = word.toLowerCase();
    if (lower === 'is:done') q.done = true;
    else if (lower === 'is:open') q.done = false;
    else if ((m = TAG.exec(word))) q.tags.push(slug(m[1]));
    else if ((m = TYPE.exec(word))) q.types.push(slug(m[1]));
    else if ((m = MODE.exec(word))) q.modes.push(slug(m[1]));
    else q.words.push(fold(word));
  }
  return q;
}

export const isEmpty = (q: Query) =>
  q.words.length + q.tags.length + q.types.length + q.modes.length === 0 && q.done === null;

const named = (name: string, token: string) =>
  slug(name).startsWith(token) ||
  slug(name)
    .split('-')
    .some((w) => w.startsWith(token));

export interface Hit<T> {
  item: T;
  score: number;
  snippet: string | null;
  inComment: boolean;
}

interface Folded {
  title: string;
  notes: string;
  comments: string[];
}

const cache = new WeakMap<object, Folded>();

function folded(item: Task | Routine): Folded {
  let f = cache.get(item);
  if (!f) {
    f = {
      title: fold(item.title),
      notes: fold(item.notes),
      comments: 'comments' in item ? item.comments.map((c) => fold(c.text)) : [],
    };
    cache.set(item, f);
  }
  return f;
}

export function excerpt(text: string, word: string, radius = 40) {
  const { folded, starts, ends } = foldMap(text);
  const at = folded.indexOf(word);
  if (at < 0) return null;
  const start = starts[at];
  const end = ends[at + word.length - 1];
  let from = Math.max(0, start - radius);
  let to = Math.min(text.length, end + radius);
  const space = text.indexOf(' ', from);
  if (from > 0 && space >= 0 && space < start) from = space + 1;
  const lastSpace = text.lastIndexOf(' ', to);
  if (to < text.length && lastSpace > end) to = lastSpace;
  if (from > 0 && /[\uDC00-\uDFFF]/.test(text[from])) from -= 1;
  if (to < text.length && /[\uDC00-\uDFFF]/.test(text[to])) to += 1;
  const body = text.slice(from, to).replace(/\s+/g, ' ').trim();
  return (from > 0 ? '…' : '') + body + (to < text.length ? '…' : '');
}

function match<T extends Task | Routine>(state: AppState, item: T, q: Query): Hit<T> | null {
  const tagNames = state.tags.filter((t) => item.tagIds.includes(t.id)).map((t) => t.name);
  const typeName = state.types.find((t) => t.id === item.typeId)?.name;
  const modeNames = state.modes.filter((m) => item.modeIds.includes(m.id)).map((m) => m.name);
  if (!q.tags.every((tok) => tagNames.some((n) => named(n, tok)))) return null;
  if (!q.types.every((tok) => typeName !== undefined && named(typeName, tok))) return null;
  if (!q.modes.every((tok) => modeNames.some((n) => named(n, tok)))) return null;

  const f = folded(item);
  const labels = fold([...tagNames, typeName ?? ''].join(' '));
  let score = 0;
  let snippet: string | null = null;
  let inComment = false;
  for (const w of q.words) {
    const inTitle = f.title.includes(w);
    const inLabels = labels.includes(w);
    const inNotes = f.notes.includes(w);
    const comment = f.comments.findIndex((c) => c.includes(w));
    if (!inTitle && !inLabels && !inNotes && comment < 0) return null;
    score += (inTitle ? 4 : 0) + (inLabels ? 2 : 0) + (inNotes ? 1 : 0) + (comment >= 0 ? 1 : 0);
    if (!inTitle && !snippet) {
      if (inNotes) snippet = excerpt(item.notes, w);
      else if (comment >= 0 && 'comments' in item) {
        snippet = excerpt(item.comments[comment].text, w);
        inComment = true;
      }
    }
  }
  return { item, score, snippet, inComment };
}

export function searchTasks(state: AppState, q: Query): Hit<Task>[] {
  return state.tasks
    .filter((t) => q.done === null || t.done === q.done)
    .map((t) => match(state, t, q))
    .filter((h): h is Hit<Task> => h !== null)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(a.item.done) - Number(b.item.done) ||
        (a.item.done
          ? (b.item.doneAt ?? 0) - (a.item.doneAt ?? 0)
          : (a.item.date ?? '9999').localeCompare(b.item.date ?? '9999')) ||
        b.item.updatedAt - a.item.updatedAt,
    );
}

export function searchRoutines(state: AppState, q: Query): Hit<Routine>[] {
  if (q.done !== null) return [];
  return state.routines
    .map((r) => match(state, r, q))
    .filter((h): h is Hit<Routine> => h !== null)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
}

export function marks(text: string, words: string[]) {
  const { folded, starts, ends } = foldMap(text);
  const ranges: [number, number][] = [];
  for (const w of words) {
    if (!w) continue;
    for (let i = folded.indexOf(w); i >= 0; i = folded.indexOf(w, i + w.length)) {
      ranges.push([starts[i], ends[i + w.length - 1]]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const parts: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [s, e] of ranges) {
    if (e <= at) continue;
    if (s > at) parts.push({ text: text.slice(at, s), hit: false });
    const last = parts.at(-1);
    if (last?.hit) last.text += text.slice(Math.max(s, at), e);
    else parts.push({ text: text.slice(Math.max(s, at), e), hit: true });
    at = e;
  }
  if (at < text.length) parts.push({ text: text.slice(at), hit: false });
  return parts;
}
