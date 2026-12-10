import type { AppState, Session, Tag, Task, Timer } from '../types';
import { TAG_COLORS } from './colors';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const dateKey = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function list<T>(v: unknown, fn: (item: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.map(fn).filter((x): x is T => x !== null);
}

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function tag(v: unknown): Tag | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return {
    id: v.id,
    name: str(v.name) || 'tag',
    color: typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : TAG_COLORS[0],
  };
}

function session(v: unknown): Session | null {
  if (!isObj(v)) return null;
  const start = num(v.start);
  const end = num(v.end);
  return start !== null && end !== null && end > start ? { start, end } : null;
}

function timer(v: unknown): Timer | null {
  if (!isObj(v) || typeof v.taskId !== 'string') return null;
  const start = num(v.start);
  return start === null ? null : { taskId: v.taskId, start };
}

const minute = (v: unknown) => {
  const n = num(v);
  return n !== null && n >= 0 && n <= 1440 ? Math.round(n) : null;
};

function task(v: unknown): Task | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  const date = dateKey(v.date);
  let start = minute(v.start);
  let end = minute(v.end);
  if (!date || start === null || end === null || end <= start) start = end = null;
  return {
    id: v.id,
    title: str(v.title),
    notes: str(v.notes),
    tagIds: strings(v.tagIds),
    date,
    start,
    end,
    estimate: num(v.estimate),
    done: v.done === true,
    doneAt: num(v.doneAt),
    sessions: list(v.sessions, session),
    createdAt: num(v.createdAt) ?? Date.now(),
  };
}

export function emptyState(): AppState {
  return { version: 1, tasks: [], tags: [], timer: null };
}

export function normalizeState(raw: unknown): AppState {
  const o = isObj(raw) ? raw : {};
  const tags = list(o.tags, tag);
  const tagIds = new Set(tags.map((t) => t.id));
  const tasks = list(o.tasks, task).map((t) => ({ ...t, tagIds: t.tagIds.filter((id) => tagIds.has(id)) }));
  const t = timer(o.timer);
  return { version: 1, tasks, tags, timer: t && tasks.some((x) => x.id === t.taskId) ? t : null };
}
