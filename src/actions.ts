import { setState } from './store';
import type { Task } from './types';
import { uid } from './lib/id';

export function addTask(fields: Partial<Task> & { title: string }) {
  const task: Task = {
    id: uid(),
    notes: '',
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
