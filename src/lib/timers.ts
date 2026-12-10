import type { AppState } from '../types';

export const MIN_SESSION = 15_000;

export function stopTimers(s: AppState, stop: (taskId: string) => boolean, now: number): AppState {
  const ending = s.timers.filter((t) => stop(t.taskId));
  if (ending.length === 0) return s;
  const kept = new Map(
    ending.filter((t) => now - t.start >= MIN_SESSION).map((t) => [t.taskId, { start: t.start, end: now }]),
  );
  return {
    ...s,
    timers: s.timers.filter((t) => !stop(t.taskId)),
    tasks: s.tasks.map((t) => {
      const session = kept.get(t.id);
      return session ? { ...t, sessions: [...t.sessions, session], updatedAt: now } : t;
    }),
  };
}
