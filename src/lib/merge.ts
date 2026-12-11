import type { AppState, Comment, Session } from '../types';
import { normalizeState } from './normalize';
import { loggedAt, sessionKey } from './timers';

type Entity = { id: string; updatedAt: number };

const newer = <T extends Entity>(a: T, b: T) => (b.updatedAt > a.updatedAt ? b : a);

function mergeLists<T extends Entity>(
  local: T[],
  incoming: T[],
  deleted: Record<string, number>,
  combine: (a: T, b: T) => T = newer,
): T[] {
  const byId = new Map<string, T>();
  for (const item of local) byId.set(item.id, item);
  for (const item of incoming) {
    const existing = byId.get(item.id);
    byId.set(item.id, existing ? combine(existing, item) : item);
  }
  return [...byId.values()].filter((item) => !(deleted[item.id] >= item.updatedAt));
}

function mergeSessions(taskId: string, a: Session[], b: Session[], deleted: Record<string, number>) {
  const byKey = new Map<string, Session>();
  for (const s of [...a, ...b]) {
    const key = sessionKey(taskId, s);
    const seen = byKey.get(key);
    if (!seen || loggedAt(s) > loggedAt(seen)) byKey.set(key, s);
  }
  return [...byKey.entries()]
    .filter(([key, s]) => !(deleted[key] >= loggedAt(s)))
    .map(([, s]) => s)
    .sort((x, y) => x.start - y.start);
}

function mergeComments(a: Comment[], b: Comment[], deleted: Record<string, number>) {
  const seen = new Set(a.map((c) => c.id));
  return [...a, ...b.filter((c) => !seen.has(c.id))]
    .filter((c) => !(deleted[c.id] >= c.at))
    .sort((x, y) => x.at - y.at);
}

export function mergeStates(local: AppState, incoming: AppState): AppState {
  const deleted = { ...local.deleted };
  for (const [id, at] of Object.entries(incoming.deleted)) deleted[id] = Math.max(deleted[id] ?? 0, at);

  const tasks = mergeLists(local.tasks, incoming.tasks, deleted, (a, b) => ({
    ...newer(a, b),
    sessions: mergeSessions(a.id, a.sessions, b.sessions, deleted),
    comments: mergeComments(a.comments, b.comments, deleted),
  }));
  const routines = mergeLists(local.routines, incoming.routines, deleted, (a, b) => ({
    ...newer(a, b),
    skips: [...new Set([...a.skips, ...b.skips])].sort(),
  }));
  const tags = mergeLists(local.tags, incoming.tags, deleted);
  const types = mergeLists(local.types, incoming.types, deleted);
  const modes = mergeLists(local.modes, incoming.modes, deleted);
  const modeWeek = mergeLists(local.modeWeek, incoming.modeWeek, deleted);
  const modeDays = mergeLists(local.modeDays, incoming.modeDays, deleted);

  return normalizeState({ ...local, tasks, routines, tags, types, modes, modeWeek, modeDays, deleted });
}
