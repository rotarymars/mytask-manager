import type { AppState, Session, Task } from '../types';
import { atMinute, formatClock, formatDuration } from './dates';

export const MIN_SESSION = 15_000;

export const sessionKey = (taskId: string, s: Session) => `${taskId}@${s.start}-${s.end}`;

export const loggedAt = (s: Session) => s.at ?? s.end;

export function removedSessions(before: Task[], after: Task[]): string[] {
  const old = new Map(before.map((t) => [t.id, t.sessions]));
  return after.flatMap((t) => {
    const prev = old.get(t.id);
    if (!prev || prev === t.sessions) return [];
    const kept = new Set(t.sessions.map((s) => sessionKey(t.id, s)));
    return prev.map((s) => sessionKey(t.id, s)).filter((key) => !kept.has(key));
  });
}

export function plannedSession(task: Task, at: number): Session | null {
  if (task.date && task.start !== null && task.end !== null) {
    return { start: atMinute(task.date, task.start), end: atMinute(task.date, task.end), at };
  }
  return task.estimate && task.estimate > 0 ? { start: at - task.estimate * 60_000, end: at, at } : null;
}

export function describePlan(plan: Pick<Task, 'start' | 'end' | 'estimate'>) {
  if (plan.start !== null && plan.end !== null) return `${formatClock(plan.start)}–${formatClock(plan.end)}`;
  return plan.estimate && plan.estimate > 0 ? formatDuration(plan.estimate) : null;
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
