import type { Task, Timer } from '../types';

export function trackedMs(task: Task, timers: Timer[] = [], now = Date.now()) {
  let ms = 0;
  for (const s of task.sessions) ms += s.end - s.start;
  for (const t of timers) if (t.taskId === task.id) ms += Math.max(0, now - t.start);
  return ms;
}

export function trackedBetween(tasks: Task[], from: number, to: number, timers: Timer[] = [], now = Date.now()) {
  let ms = 0;
  const add = (start: number, end: number) => {
    ms += Math.max(0, Math.min(end, to) - Math.max(start, from));
  };
  for (const t of tasks) for (const s of t.sessions) add(s.start, s.end);
  for (const t of timers) add(t.start, now);
  return ms;
}

export function trackedByGroup<K>(tasks: Task[], keys: (task: Task) => K[], from: number, to: number) {
  const totals = new Map<K, number>();
  for (const task of tasks) {
    const ms = trackedBetween([task], from, to);
    if (ms > 0) for (const key of keys(task)) totals.set(key, (totals.get(key) ?? 0) + ms);
  }
  return totals;
}

export function plannedLength(task: Task, tasks: Task[]) {
  if (task.start !== null && task.end !== null) return task.end - task.start;
  if (task.estimate) return task.estimate;
  const typical = typicalMinutes(tasks, task);
  return typical ? Math.max(15, Math.round(typical.avg / 15) * 15) : 30;
}

export function plannedMinutes(task: Task) {
  if (task.start !== null && task.end !== null) return task.end - task.start;
  return task.estimate ?? 0;
}

export interface Summary {
  count: number;
  total: number;
  avg: number;
  median: number;
  min: number;
  max: number;
  estimated: number;
  estimateRatio: number | null;
}

export interface Completed {
  task: Task;
  minutes: number;
}

export function completedWithTime(tasks: Task[], since: number | null = null): Completed[] {
  const result: Completed[] = [];
  for (const task of tasks) {
    if (!task.done || task.doneAt === null || (since !== null && task.doneAt < since)) continue;
    const ms = trackedMs(task);
    if (ms > 0) result.push({ task, minutes: ms / 60_000 });
  }
  return result;
}

export function summarize(items: Completed[]): Summary {
  const values = items.map((i) => i.minutes).sort((a, b) => a - b);
  const count = values.length;
  const total = values.reduce((a, b) => a + b, 0);
  const mid = Math.floor(count / 2);
  const median = count === 0 ? 0 : count % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  const withEstimate = items.filter((i) => i.task.estimate && !i.task.asPlanned);
  const estimateTotal = withEstimate.reduce((a, i) => a + (i.task.estimate ?? 0), 0);
  const actualTotal = withEstimate.reduce((a, i) => a + i.minutes, 0);
  return {
    count,
    total,
    avg: count ? total / count : 0,
    median,
    min: count ? values[0] : 0,
    max: count ? values[count - 1] : 0,
    estimated: withEstimate.length,
    estimateRatio: estimateTotal > 0 ? actualTotal / estimateTotal : null,
  };
}

export function groupBy<K>(items: Completed[], keys: (task: Task) => K[]): Map<K, Completed[]> {
  const groups = new Map<K, Completed[]>();
  for (const item of items) {
    for (const key of keys(item.task)) {
      const list = groups.get(key);
      if (list) list.push(item);
      else groups.set(key, [item]);
    }
  }
  return groups;
}

export function recentAverage(tasks: Task[], match: (t: Task) => boolean, limit = 20) {
  const items = completedWithTime(tasks.filter(match))
    .sort((a, b) => (b.task.doneAt ?? 0) - (a.task.doneAt ?? 0))
    .slice(0, limit);
  if (items.length === 0) return null;
  return { avg: items.reduce((a, i) => a + i.minutes, 0) / items.length, count: items.length };
}

export function describeEstimate(ratio: number | null) {
  if (ratio === null) return '';
  const diff = Math.round((ratio - 1) * 100);
  if (Math.abs(diff) < 5) return 'on target';
  return diff > 0 ? `${diff}% over` : `${-diff}% under`;
}

export function typicalMinutes(tasks: Task[], task: Pick<Task, 'id' | 'typeId' | 'routineId'>) {
  if (task.routineId) {
    const avg = recentAverage(tasks, (t) => t.routineId === task.routineId && t.id !== task.id);
    if (avg) return { ...avg, source: 'routine' as const };
  }
  if (task.typeId) {
    const avg = recentAverage(tasks, (t) => t.typeId === task.typeId && t.id !== task.id);
    if (avg) return { ...avg, source: 'type' as const };
  }
  return null;
}
