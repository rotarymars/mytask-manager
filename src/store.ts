import { useSyncExternalStore } from 'react';
import type { AppState, Task } from './types';

const KEY = 'mytask-manager';

function emptyState(): AppState {
  return { version: 1, tasks: [] };
}

function load(): AppState {
  const raw = localStorage.getItem(KEY);
  if (!raw) return emptyState();
  try {
    const parsed = JSON.parse(raw);
    return { ...emptyState(), tasks: Array.isArray(parsed.tasks) ? (parsed.tasks as Task[]) : [] };
  } catch {
    localStorage.setItem(`${KEY}:broken:${Date.now()}`, raw);
    return emptyState();
  }
}

let state = load();
const listeners = new Set<() => void>();
let saveTimer: number | undefined;

function save() {
  window.clearTimeout(saveTimer);
  saveTimer = undefined;
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function getState() {
  return state;
}

export function setState(update: (s: AppState) => AppState) {
  const next = update(state);
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 250);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppState() {
  return useSyncExternalStore(subscribe, getState);
}

window.addEventListener('beforeunload', () => {
  if (saveTimer !== undefined) save();
});
