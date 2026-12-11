import type {
  AppState,
  Comment,
  ModeDay,
  ModeSpan,
  Repeat,
  Routine,
  Session,
  Settings,
  Tag,
  Task,
  TaskType,
  TimeMode,
  Timer,
} from '../types';
import { todayKey } from './dates';
import { TAG_COLORS } from './colors';
import { WEEK_IDS, emptyWeek, tidy } from './modes';
import { fixParents } from './subtasks';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const dateKey = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function list<T>(v: unknown, fn: (item: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.map(fn).filter((x): x is T => x !== null);
}

function uniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((x) => {
    if (seen.has(x.id)) return false;
    seen.add(x.id);
    return true;
  });
}

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function tag(v: unknown): Tag | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return {
    id: v.id,
    name: str(v.name) || 'tag',
    color: typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : TAG_COLORS[0],
    updatedAt: num(v.updatedAt) ?? 0,
  };
}

function taskType(v: unknown): TaskType | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return { id: v.id, name: str(v.name) || 'type', updatedAt: num(v.updatedAt) ?? 0 };
}

function timeMode(v: unknown): TimeMode | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return {
    id: v.id,
    name: str(v.name) || 'mode',
    color: typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : TAG_COLORS[0],
    updatedAt: num(v.updatedAt) ?? 0,
  };
}

function stamps(v: Obj) {
  const createdAt = num(v.createdAt) ?? 0;
  return { createdAt, updatedAt: num(v.updatedAt) ?? createdAt };
}

function tombstones(v: unknown) {
  const out: Record<string, number> = {};
  if (isObj(v)) {
    for (const [id, at] of Object.entries(v)) if (num(at) !== null) out[id] = at as number;
  }
  return out;
}

function session(v: unknown): Session | null {
  if (!isObj(v)) return null;
  const start = num(v.start);
  const end = num(v.end);
  if (start === null || end === null || end <= start) return null;
  const at = num(v.at);
  return at === null ? { start, end } : { start, end, at };
}

function comment(v: unknown): Comment | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  const text = str(v.text).trim();
  const at = num(v.at);
  return text && at !== null ? { id: v.id, text, at } : null;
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

function timeRange(v: Obj): [number | null, number | null] {
  const start = minute(v.start);
  const end = minute(v.end);
  return start === null || end === null || end <= start ? [null, null] : [start, end];
}

function modeSpan(v: unknown): ModeSpan | null {
  if (!isObj(v) || typeof v.modeId !== 'string') return null;
  const [start, end] = timeRange(v);
  return start !== null && end !== null ? { start, end, modeId: v.modeId } : null;
}

function modeDay(v: unknown): ModeDay | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return { id: v.id, spans: list(v.spans, modeSpan), updatedAt: num(v.updatedAt) ?? 0 };
}

function task(v: unknown): Task | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  const date = dateKey(v.date);
  const [start, end] = date ? timeRange(v) : [null, null];
  return {
    id: v.id,
    title: str(v.title),
    parentId: typeof v.parentId === 'string' ? v.parentId : null,
    notes: str(v.notes),
    tagIds: strings(v.tagIds),
    typeId: typeof v.typeId === 'string' ? v.typeId : null,
    modeIds: [...new Set(strings(v.modeIds))],
    date,
    deadline: dateKey(v.deadline),
    start,
    end,
    estimate: num(v.estimate),
    asPlanned: v.asPlanned === true,
    done: v.done === true,
    doneAt: num(v.doneAt),
    sessions: list(v.sessions, session),
    comments: uniqueIds(list(v.comments, comment)).sort((a, b) => a.at - b.at),
    routineId: typeof v.routineId === 'string' ? v.routineId : null,
    routineDate: dateKey(v.routineDate),
    ...stamps(v),
  };
}

function repeat(v: unknown): Repeat {
  const o = isObj(v) ? v : {};
  const interval = Math.max(1, Math.round(num(o.interval) ?? 1));
  if (o.type === 'weekly') {
    const days = Array.isArray(o.days) ? o.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
    return { type: 'weekly', interval, days: days.length ? [...new Set(days as number[])].sort() : [1] };
  }
  if (o.type === 'monthly') {
    return { type: 'monthly', day: Math.min(31, Math.max(1, Math.round(num(o.day) ?? 1))) };
  }
  return { type: 'daily', interval };
}

function routine(v: unknown): Routine | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  const [start, end] = timeRange(v);
  return {
    id: v.id,
    title: str(v.title),
    notes: str(v.notes),
    tagIds: strings(v.tagIds),
    typeId: typeof v.typeId === 'string' ? v.typeId : null,
    modeIds: [...new Set(strings(v.modeIds))],
    repeat: repeat(v.repeat),
    startDate: dateKey(v.startDate) ?? todayKey(),
    start,
    end,
    estimate: num(v.estimate),
    asPlanned: v.asPlanned === true,
    active: v.active !== false,
    skips: strings(v.skips).filter((d) => dateKey(d)),
    ...stamps(v),
  };
}

const hour = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;

function settings(v: unknown): Settings {
  const o = isObj(v) ? v : {};
  const dayStart = hour(o.dayStart, 0, 23) ?? 6;
  return {
    weekStart: o.weekStart === 0 ? 0 : 1,
    dayStart,
    dayEnd: hour(o.dayEnd, dayStart + 1, 24) ?? 24,
    theme: o.theme === 'light' || o.theme === 'dark' ? o.theme : 'system',
    askDuration: o.askDuration !== false,
  };
}

export function emptyState(): AppState {
  return {
    version: 1,
    tasks: [],
    tags: [],
    types: [],
    modes: [],
    modeWeek: emptyWeek(),
    modeDays: [],
    routines: [],
    timers: [],
    deleted: {},
    settings: settings(null),
  };
}

export function normalizeState(raw: unknown): AppState {
  const o = isObj(raw) ? raw : {};
  const tags = uniqueIds(list(o.tags, tag));
  const types = uniqueIds(list(o.types, taskType));
  const modes = uniqueIds(list(o.modes, timeMode));
  const tagIds = new Set(tags.map((t) => t.id));
  const typeIds = new Set(types.map((t) => t.id));
  const modeIds = new Set(modes.map((m) => m.id));
  const known = <T extends { tagIds: string[]; typeId: string | null; modeIds: string[] }>(x: T): T => ({
    ...x,
    tagIds: x.tagIds.filter((id) => tagIds.has(id)),
    typeId: x.typeId && typeIds.has(x.typeId) ? x.typeId : null,
    modeIds: x.modeIds.filter((id) => modeIds.has(id)),
  });
  const painted = (d: ModeDay): ModeDay => ({ ...d, spans: tidy(d.spans.filter((s) => modeIds.has(s.modeId))) });
  const week = list(o.modeWeek, modeDay);
  const modeWeek = WEEK_IDS.map((id) => painted(week.find((d) => d.id === id) ?? { id, spans: [], updatedAt: 0 }));
  const modeDays = uniqueIds(list(o.modeDays, modeDay).filter((d) => dateKey(d.id))).map(painted);
  const routines = uniqueIds(list(o.routines, routine)).map(known);
  const routineIds = new Set(routines.map((r) => r.id));
  const tasks = fixParents(
    uniqueIds(list(o.tasks, task))
      .map(known)
      .map((t) => (t.routineId && routineIds.has(t.routineId) ? t : { ...t, routineId: null, routineDate: null })),
  );
  const taskIds = new Set(tasks.map((x) => x.id));
  const running = [...list(o.timers, timer), timer(o.timer)].filter(
    (t): t is Timer => t !== null && taskIds.has(t.taskId),
  );
  const timers = running
    .filter((t, i) => running.findIndex((x) => x.taskId === t.taskId) === i)
    .sort((a, b) => a.start - b.start);
  return {
    version: 1,
    tasks,
    tags,
    types,
    modes,
    modeWeek,
    modeDays,
    routines,
    timers,
    deleted: tombstones(o.deleted),
    settings: settings(o.settings),
  };
}
