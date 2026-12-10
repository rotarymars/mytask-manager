import { useSyncExternalStore } from 'react';
import type { AppState } from './types';
import { emptyState, normalizeState } from './lib/normalize';
import { mergeStates } from './lib/merge';

const KEY = 'mytask-manager';
const EXPORT_KEY = `${KEY}:last-export`;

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
let exportedAt = Number(localStorage.getItem(EXPORT_KEY)) || null;
const listeners = new Set<() => void>();
let saveTimer: number | undefined;

function emit() {
  listeners.forEach((l) => l());
}

function save() {
  window.clearTimeout(saveTimer);
  saveTimer = undefined;
  localStorage.setItem(KEY, JSON.stringify(state));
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

export function markExported() {
  exportedAt = Date.now();
  localStorage.setItem(EXPORT_KEY, String(exportedAt));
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
