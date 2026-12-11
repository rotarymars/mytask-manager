import type { DateKey, Session, Task } from '../types';
import { plannedSession } from './timers';

type Linked = Pick<Task, 'id' | 'parentId'>;

export function fixParents<T extends Linked>(tasks: T[]): T[] {
  const ids = new Set(tasks.map((t) => t.id));
  const parent = new Map(
    tasks.map((t) => [t.id, t.parentId && t.parentId !== t.id && ids.has(t.parentId) ? t.parentId : null]),
  );
  for (const t of tasks) {
    const seen = new Set<string>();
    let p = parent.get(t.id) ?? null;
    while (p && !seen.has(p)) {
      if (p === t.id) {
        parent.set(t.id, null);
        break;
      }
      seen.add(p);
      p = parent.get(p) ?? null;
    }
  }
  return tasks.map((t) => (parent.get(t.id) === t.parentId ? t : { ...t, parentId: parent.get(t.id) ?? null }));
}

export function descendants<T extends Linked>(tasks: T[], id: string, follow: (t: T) => boolean = () => true): T[] {
  const out: T[] = [];
  const seen = new Set([id]);
  const stack = [id];
  while (stack.length) {
    const pid = stack.pop();
    for (const t of tasks) {
      if (t.parentId !== pid || seen.has(t.id) || !follow(t)) continue;
      seen.add(t.id);
      out.push(t);
      stack.push(t.id);
    }
  }
  return out;
}

export function ancestors<T extends Linked>(tasks: T[], id: string): T[] {
  const out: T[] = [];
  const seen = new Set([id]);
  let p = tasks.find((t) => t.id === id)?.parentId;
  while (p && !seen.has(p)) {
    seen.add(p);
    const parent = tasks.find((t) => t.id === p);
    if (!parent) break;
    out.unshift(parent);
    p = parent.parentId;
  }
  return out;
}

export function progress(tasks: Task[], id: string) {
  const kids = tasks.filter((t) => t.parentId === id);
  return { done: kids.filter((t) => t.done).length, total: kids.length };
}

const same = (a: Session, b: Session) => a.start === b.start && a.end === b.end;

function finish(t: Task, at: number): Task {
  const plan = t.asPlanned && t.sessions.length === 0 ? plannedSession(t, at) : null;
  return { ...t, done: true, doneAt: at, sessions: plan ? [plan] : t.sessions, updatedAt: at };
}

function reopen(t: Task, at: number): Task {
  const plan = t.asPlanned && t.doneAt !== null ? plannedSession(t, t.doneAt) : null;
  const sessions = plan ? t.sessions.filter((x) => !same(x, plan)) : t.sessions;
  return { ...t, done: false, doneAt: null, sessions, updatedAt: at };
}

export function setDone(tasks: Task[], id: string, done: boolean, at: number): Task[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) return tasks;
  const along = new Set(
    descendants(tasks, id)
      .filter((t) => (done ? !t.done : t.done && t.doneAt === task.doneAt))
      .map((t) => t.id),
  );
  return tasks.map((t) => (t.id === id || along.has(t.id) ? (done ? finish(t, at) : reopen(t, at)) : t));
}

export function followDate(tasks: Task[], id: string, from: DateKey | null, to: DateKey | null, at: number): Task[] {
  if (from === to) return tasks;
  const moving = new Set(descendants(tasks, id, (t) => !t.done && t.date === from).map((t) => t.id));
  if (moving.size === 0) return tasks;
  return tasks.map((t) =>
    moving.has(t.id) ? { ...t, date: to, start: to ? t.start : null, end: to ? t.end : null, updatedAt: at } : t,
  );
}
