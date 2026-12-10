import { useSyncExternalStore } from 'react';
import type { AppState } from './types';
import { emptyState, normalizeState } from './lib/normalize';

const KEY = 'mytask-manager';

function load(): AppState {
  const raw = localStorage.getItem(KEY);
  if (!raw) return emptyState();
  try {
    return normalizeState(JSON.parse(raw));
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

const EXPORT_KEY = `${KEY}:last-export`;
let exportedAt = Number(localStorage.getItem(EXPORT_KEY)) || null;

export function useLastExport() {
  return useSyncExternalStore(subscribe, () => exportedAt);
}

export function markExported() {
  exportedAt = Date.now();
  localStorage.setItem(EXPORT_KEY, String(exportedAt));
  listeners.forEach((l) => l());
}
