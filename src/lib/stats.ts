import type { Task, Timer } from '../types';

export function trackedMs(task: Task, timer: Timer | null = null, now = Date.now()) {
  let ms = 0;
  for (const s of task.sessions) ms += s.end - s.start;
  if (timer && timer.taskId === task.id) ms += Math.max(0, now - timer.start);
  return ms;
}

export function trackedBetween(tasks: Task[], from: number, to: number, timer: Timer | null = null, now = Date.now()) {
  let ms = 0;
  const add = (start: number, end: number) => {
    ms += Math.max(0, Math.min(end, to) - Math.max(start, from));
  };
  for (const t of tasks) for (const s of t.sessions) add(s.start, s.end);
  if (timer) add(timer.start, now);
  return ms;
}

export function plannedMinutes(task: Task) {
  if (task.start !== null && task.end !== null) return task.end - task.start;
  return task.estimate ?? 0;
}
