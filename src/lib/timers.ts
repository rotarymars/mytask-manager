import type { AppState, Session, Task } from '../types';
import { atMinute } from './dates';

export const MIN_SESSION = 15_000;

export function plannedSession(task: Task, at: number): Session | null {
  if (task.date && task.start !== null && task.end !== null) {
    return { start: atMinute(task.date, task.start), end: atMinute(task.date, task.end) };
  }
  return task.estimate && task.estimate > 0 ? { start: at - task.estimate * 60_000, end: at } : null;
}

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
