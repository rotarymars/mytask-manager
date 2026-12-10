import type { Task, Timer } from '../types';

export function trackedMs(task: Task, timer: Timer | null = null, now = Date.now()) {
  let ms = 0;
  for (const s of task.sessions) ms += s.end - s.start;
  if (timer && timer.taskId === task.id) ms += Math.max(0, now - timer.start);
  return ms;
}
