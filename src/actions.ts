import { setState } from './store';
import type { AppState, Tag, Task } from './types';
import { uid } from './lib/id';
import { nextColor } from './lib/colors';

export function addTask(fields: Partial<Task> & { title: string }) {
  const task: Task = {
    id: uid(),
    notes: '',
    tagIds: [],
    date: null,
    start: null,
    end: null,
    estimate: null,
    done: false,
    doneAt: null,
    sessions: [],
    createdAt: Date.now(),
    ...fields,
  };
  setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
  return task.id;
}

export function updateTask(id: string, patch: Partial<Task>) {
  setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
}

export function scheduleTask(id: string, date: string, start: number, end: number) {
  updateTask(id, { date, start, end });
}

export function moveTasks(ids: string[], date: string) {
  setState((s) => ({ ...s, tasks: s.tasks.map((t) => (ids.includes(t.id) ? { ...t, date } : t)) }));
}

export function toggleDone(id: string) {
  setState((s) => {
    const next = s.timer?.taskId === id ? endTimer(s) : s;
    return {
      ...next,
      tasks: next.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, doneAt: t.done ? null : Date.now() } : t)),
    };
  });
}

export function deleteTask(id: string) {
  setState((s) => ({
    ...s,
    tasks: s.tasks.filter((t) => t.id !== id),
    timer: s.timer?.taskId === id ? null : s.timer,
  }));
}

const MIN_SESSION = 15_000;

function endTimer(s: AppState): AppState {
  if (!s.timer) return s;
  const { taskId, start } = s.timer;
  const end = Date.now();
  if (end - start < MIN_SESSION) return { ...s, timer: null };
  return {
    ...s,
    timer: null,
    tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, sessions: [...t.sessions, { start, end }] } : t)),
  };
}

export function startTimer(id: string) {
  setState((s) => ({ ...endTimer(s), timer: { taskId: id, start: Date.now() } }));
}

export function stopTimer() {
  setState(endTimer);
}

export function addTag(name: string) {
  const id = uid();
  setState((s) => ({ ...s, tags: [...s.tags, { id, name, color: nextColor(s.tags.map((t) => t.color)) }] }));
  return id;
}

export function updateTag(id: string, patch: Partial<Tag>) {
  setState((s) => ({ ...s, tags: s.tags.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
}

export function deleteTag(id: string) {
  setState((s) => ({
    ...s,
    tags: s.tags.filter((t) => t.id !== id),
    tasks: s.tasks.map((t) => (t.tagIds.includes(id) ? { ...t, tagIds: t.tagIds.filter((x) => x !== id) } : t)),
  }));
}
