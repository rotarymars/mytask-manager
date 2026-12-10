import { setState } from './store';
import type { Tag, Task } from './types';
import { uid } from './lib/id';
import { nextColor } from './lib/colors';

export function addTask(fields: Partial<Task> & { title: string }) {
  const task: Task = {
    id: uid(),
    notes: '',
    tagIds: [],
    date: null,
    estimate: null,
    done: false,
    doneAt: null,
    createdAt: Date.now(),
    ...fields,
  };
  setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
  return task.id;
}

export function updateTask(id: string, patch: Partial<Task>) {
  setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
}

export function toggleDone(id: string) {
  setState((s) => ({
    ...s,
    tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, doneAt: t.done ? null : Date.now() } : t)),
  }));
}

export function deleteTask(id: string) {
  setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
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
