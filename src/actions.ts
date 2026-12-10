import { setState } from './store';
import type { AppState, Routine, Tag, Task } from './types';
import { uid } from './lib/id';
import { nextColor } from './lib/colors';
import { makeOccurrence, parseOccurrenceId } from './lib/routines';
import { todayKey } from './lib/dates';

function materialize(s: AppState, id: string): AppState {
  if (s.tasks.some((t) => t.id === id)) return s;
  const occ = parseOccurrenceId(id);
  const routine = occ && s.routines.find((r) => r.id === occ.routineId);
  if (!routine) return s;
  return { ...s, tasks: [...s.tasks, makeOccurrence(routine, occ.date)] };
}

function mapTask(s: AppState, id: string, fn: (t: Task) => Task): AppState {
  const next = materialize(s, id);
  return { ...next, tasks: next.tasks.map((t) => (t.id === id ? fn(t) : t)) };
}

export function addTask(fields: Partial<Task> & { title: string }) {
  const task: Task = {
    id: uid(),
    notes: '',
    tagIds: [],
    date: null,
    start: null,
    end: null,
    estimate: null,
    done: false,
    doneAt: null,
    sessions: [],
    routineId: null,
    routineDate: null,
    createdAt: Date.now(),
    ...fields,
  };
  setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
  return task.id;
}

export function updateTask(id: string, patch: Partial<Task>) {
  setState((s) => mapTask(s, id, (t) => ({ ...t, ...patch })));
}

export function scheduleTask(id: string, date: string, start: number, end: number) {
  updateTask(id, { date, start, end });
}

export function moveTasks(ids: string[], date: string) {
  setState((s) => ids.reduce((acc, id) => mapTask(acc, id, (t) => ({ ...t, date })), s));
}

export function toggleDone(id: string) {
  setState((s) => {
    const next = s.timer?.taskId === id ? endTimer(s) : s;
    return mapTask(next, id, (t) => ({ ...t, done: !t.done, doneAt: t.done ? null : Date.now() }));
  });
}

export function deleteTask(id: string) {
  setState((s) => {
    const task = s.tasks.find((t) => t.id === id);
    const occ = parseOccurrenceId(id);
    const routineId = task ? task.routineId : occ?.routineId;
    const routineDate = task ? task.routineDate : occ?.date;
    return {
      ...s,
      tasks: s.tasks.filter((t) => t.id !== id),
      routines: s.routines.map((r) =>
        r.id === routineId && routineDate && !r.skips.includes(routineDate)
          ? { ...r, skips: [...r.skips, routineDate] }
          : r,
      ),
      timer: s.timer?.taskId === id ? null : s.timer,
    };
  });
}

const MIN_SESSION = 15_000;

function endTimer(s: AppState): AppState {
  if (!s.timer) return s;
  const { taskId, start } = s.timer;
  const end = Date.now();
  if (end - start < MIN_SESSION) return { ...s, timer: null };
  return {
    ...s,
    timer: null,
    tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, sessions: [...t.sessions, { start, end }] } : t)),
  };
}

export function startTimer(id: string) {
  setState((s) => ({ ...materialize(endTimer(s), id), timer: { taskId: id, start: Date.now() } }));
}

export function stopTimer() {
  setState(endTimer);
}

export function addTag(name: string) {
  const id = uid();
  setState((s) => ({ ...s, tags: [...s.tags, { id, name, color: nextColor(s.tags.map((t) => t.color)) }] }));
  return id;
}

export function updateTag(id: string, patch: Partial<Tag>) {
  setState((s) => ({ ...s, tags: s.tags.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
}

export function deleteTag(id: string) {
  const strip = <T extends { tagIds: string[] }>(x: T): T =>
    x.tagIds.includes(id) ? { ...x, tagIds: x.tagIds.filter((t) => t !== id) } : x;
  setState((s) => ({
    ...s,
    tags: s.tags.filter((t) => t.id !== id),
    tasks: s.tasks.map(strip),
    routines: s.routines.map(strip),
  }));
}

export function addRoutine(fields: Partial<Routine> & { title: string }) {
  const routine: Routine = {
    id: uid(),
    notes: '',
    tagIds: [],
    repeat: { type: 'daily', interval: 1 },
    startDate: todayKey(),
    start: null,
    end: null,
    estimate: null,
    active: true,
    skips: [],
    createdAt: Date.now(),
    ...fields,
  };
  setState((s) => ({ ...s, routines: [...s.routines, routine] }));
  return routine.id;
}

export function updateRoutine(id: string, patch: Partial<Routine>) {
  setState((s) => ({ ...s, routines: s.routines.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
}

export function deleteRoutine(id: string) {
  setState((s) => ({
    ...s,
    routines: s.routines.filter((r) => r.id !== id),
    tasks: s.tasks.map((t) => (t.routineId === id ? { ...t, routineId: null, routineDate: null } : t)),
  }));
}
