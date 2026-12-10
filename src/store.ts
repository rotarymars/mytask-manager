import { useSyncExternalStore } from 'react';
import type { AppState } from './types';
import { emptyState, normalizeState } from './lib/normalize';
import { mergeStates } from './lib/merge';

const KEY = 'mytask-manager';
const EXPORT_KEY = `${KEY}:last-export`;

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function load(): AppState {
  const raw = read(KEY);
  if (!raw) return emptyState();
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    write(`${KEY}:broken:${Date.now()}`, raw);
    return emptyState();
  }
}

let state = load();
let exportedAt = Number(read(EXPORT_KEY)) || null;
let saveFailed = false;
const listeners = new Set<() => void>();
let saveTimer: number | undefined;

function emit() {
  listeners.forEach((l) => l());
}

function save() {
  window.clearTimeout(saveTimer);
  saveTimer = undefined;
  const failed = !write(KEY, JSON.stringify(state));
  if (failed !== saveFailed) {
    saveFailed = failed;
    emit();
  }
}

function flush() {
  if (saveTimer !== undefined) save();
}

export function getState() {
  return state;
}

export function setState(update: (s: AppState) => AppState) {
  const next = update(state);
  if (next === state) return;
  state = next;
  emit();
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

export function useLastExport() {
  return useSyncExternalStore(subscribe, () => exportedAt);
}

export function useSaveFailed() {
  return useSyncExternalStore(subscribe, () => saveFailed);
}

export function markExported() {
  exportedAt = Date.now();
  write(EXPORT_KEY, String(exportedAt));
  emit();
}

window.addEventListener('storage', (e) => {
  if (e.storageArea !== localStorage) return;
  if (e.key === KEY && e.newValue) {
    let incoming: AppState;
    try {
      incoming = normalizeState(JSON.parse(e.newValue));
    } catch {
      return;
    }
    state = saveTimer === undefined ? incoming : mergeStates(incoming, state);
    emit();
  } else if (e.key === EXPORT_KEY) {
    exportedAt = Number(e.newValue) || null;
    emit();
  }
});

window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});
