import { useSyncExternalStore } from 'react';

function getHash() {
  return window.location.hash.replace(/^#\/?/, '');
}

function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, getHash);
  return hash.split('/').filter(Boolean);
}

export function navigate(path: string) {
  window.location.hash = path;
}
