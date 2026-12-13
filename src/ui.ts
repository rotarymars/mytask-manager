import { useSyncExternalStore } from 'react';
import type { Task } from './types';

export type EditTarget = { id: string } | { defaults: Partial<Task> };

interface UIState {
  editing: EditTarget | null;
  routine: string | null;
  asking: string | null;
  folded: string[];
  zoom: number;
}

const FOLDED_KEY = 'mytask-manager:folded';
const ZOOM_KEY = 'mytask-manager:timeline-zoom';

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;

export const clampZoom = (z: number) => Math.round(Math.min(Math.max(z, ZOOM_MIN), ZOOM_MAX) * 100) / 100;

function loadFolded(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadZoom(): number {
  try {
    const z = Number(localStorage.getItem(ZOOM_KEY));
    return Number.isFinite(z) && z > 0 ? clampZoom(z) : ZOOM_MIN;
  } catch {
    return ZOOM_MIN;
  }
}

let ui: UIState = { editing: null, routine: null, asking: null, folded: loadFolded(), zoom: loadZoom() };
const listeners = new Set<() => void>();

function set(patch: Partial<UIState>) {
  ui = { ...ui, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useUI() {
  return useSyncExternalStore(subscribe, () => ui);
}

export const openTask = (id: string) => set({ editing: { id } });
export const newTask = (defaults: Partial<Task> = {}) => set({ editing: { defaults } });
export const closeEditor = () => set({ editing: null });

export const openRoutine = (id: string) => set({ routine: id, editing: null });
export const newRoutine = () => set({ routine: 'new', editing: null });
export const closeRoutine = () => set({ routine: null });

export const askDuration = (id: string) => set({ asking: id });
export const closeAsk = () => set({ asking: null });

export function toggleFolded(id: string) {
  const folded = ui.folded.includes(id) ? ui.folded.filter((x) => x !== id) : [...ui.folded, id];
  set({ folded });
  try {
    localStorage.setItem(FOLDED_KEY, JSON.stringify(folded));
  } catch {
    return;
  }
}

export function setZoom(z: number) {
  const zoom = clampZoom(z);
  if (zoom === ui.zoom) return;
  set({ zoom });
  try {
    localStorage.setItem(ZOOM_KEY, String(zoom));
  } catch {
    return;
  }
}

export const dnd: { taskId: string | null } = { taskId: null };
