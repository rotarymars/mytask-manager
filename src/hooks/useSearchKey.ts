import { useEffect } from 'react';
import { navigate } from './useRoute';

export function useSearchKey() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]'))
        return;
      e.preventDefault();
      const input = document.querySelector<HTMLInputElement>('.search-input');
      if (input) input.focus();
      else navigate('/search');
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
