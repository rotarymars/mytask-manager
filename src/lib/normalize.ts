import type { AppState, Task } from '../types';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const dateKey = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function list<T>(v: unknown, fn: (item: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.map(fn).filter((x): x is T => x !== null);
}

function task(v: unknown): Task | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return {
    id: v.id,
    title: str(v.title),
    notes: str(v.notes),
    date: dateKey(v.date),
    estimate: num(v.estimate),
    done: v.done === true,
    doneAt: num(v.doneAt),
    createdAt: num(v.createdAt) ?? Date.now(),
  };
}

export function emptyState(): AppState {
  return { version: 1, tasks: [] };
}

export function normalizeState(raw: unknown): AppState {
  const o = isObj(raw) ? raw : {};
  return { version: 1, tasks: list(o.tasks, task) };
}
