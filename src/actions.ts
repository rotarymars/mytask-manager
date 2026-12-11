import { getState, setState } from './store';
import type { AppState, DateKey, ModeDay, Routine, Session, Settings, Tag, Task, TaskType, TimeMode } from './types';
import { uid } from './lib/id';
import { nextColor } from './lib/colors';
import { findTask, makeOccurrence, parseOccurrenceId } from './lib/routines';
import { todayKey } from './lib/dates';
import { findType } from './lib/taskTypes';
import { paint, paintOverrides, sameSpans, tidy } from './lib/modes';
import { descendants, followDate, setDone } from './lib/subtasks';
import { removedSessions, stopTimers } from './lib/timers';

const touch = <T extends { updatedAt: number }>(x: T): T => ({ ...x, updatedAt: Date.now() });

const KEEP_DELETED = 400 * 86_400_000;

function tombstone(s: AppState, ...ids: string[]): Record<string, number> {
  const now = Date.now();
  const kept = Object.entries(s.deleted).filter(([, at]) => now - at < KEEP_DELETED);
  return Object.fromEntries([...kept, ...ids.map((id) => [id, now])]);
}

function forgetSessions(before: AppState, after: AppState): AppState {
  const gone = removedSessions(before.tasks, after.tasks);
  return gone.length ? { ...after, deleted: tombstone(after, ...gone) } : after;
}

function materialize(s: AppState, id: string): AppState {
  if (s.tasks.some((t) => t.id === id)) return s;
  const occ = parseOccurrenceId(id);
  const routine = occ && s.routines.find((r) => r.id === occ.routineId);
  if (!routine) return s;
  return { ...s, tasks: [...s.tasks, makeOccurrence(routine, occ.date)] };
}

function mapTask(s: AppState, id: string, fn: (t: Task) => Task): AppState {
  const next = materialize(s, id);
  return { ...next, tasks: next.tasks.map((t) => (t.id === id ? touch(fn(t)) : t)) };
}

function blankTask(now: number): Omit<Task, 'title'> {
  return {
    id: uid(),
    parentId: null,
    notes: '',
    tagIds: [],
    typeId: null,
    modeIds: [],
    date: null,
    deadline: null,
    start: null,
    end: null,
    estimate: null,
    asPlanned: false,
    done: false,
    doneAt: null,
    sessions: [],
    comments: [],
    routineId: null,
    routineDate: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function addTask(fields: Partial<Task> & { title: string }) {
  const task: Task = { ...blankTask(Date.now()), ...fields };
  setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
  return task.id;
}

export function addSubtask(parentId: string, fields: Partial<Task> & { title: string }) {
  const task = blankTask(Date.now());
  setState((s) => {
    const next = materialize(s, parentId);
    const parent = next.tasks.find((t) => t.id === parentId);
    if (!parent) return s;
    const child: Task = {
      ...task,
      parentId,
      date: parent.date,
      tagIds: [...parent.tagIds],
      modeIds: [...parent.modeIds],
      ...fields,
    };
    return { ...next, tasks: [...next.tasks, child] };
  });
  return task.id;
}

function patchTask(s: AppState, id: string, patch: Partial<Task>): AppState {
  const next = mapTask(s, id, (t) => ({ ...t, ...patch }));
  const before = findTask(s, id);
  if (!before || patch.date === undefined || patch.date === before.date) return next;
  return { ...next, tasks: followDate(next.tasks, id, before.date, patch.date, Date.now()) };
}

export function updateTask(id: string, patch: Partial<Task>) {
  setState((s) => forgetSessions(s, patchTask(s, id, patch)));
}

export function scheduleTask(id: string, date: string, start: number, end: number) {
  updateTask(id, { date, start, end });
}

export interface Place {
  id: string;
  date: DateKey | null;
  start: number | null;
  end: number | null;
}

export function placeTasks(places: Place[]) {
  setState((s) => places.reduce((acc, { id, ...when }) => patchTask(acc, id, when), s));
}

export function moveTasks(ids: string[], date: string) {
  setState((s) => ids.reduce((acc, id) => patchTask(acc, id, { date }), s));
}

export function toggleDone(id: string) {
  setState((s) => {
    let next = materialize(s, id);
    const task = next.tasks.find((t) => t.id === id);
    if (!task) return s;
    const at = Date.now();
    if (!task.done) {
      const closing = new Set([id, ...descendants(next.tasks, id).map((t) => t.id)]);
      next = stopTimers(next, (taskId) => closing.has(taskId), at);
    }
    return forgetSessions(s, { ...next, tasks: setDone(next.tasks, id, !task.done, at) });
  });
}

export function deleteTask(id: string) {
  setState((s) => {
    const gone = [...s.tasks.filter((t) => t.id === id), ...descendants(s.tasks, id)];
    const ids = new Set([id, ...gone.map((t) => t.id)]);
    const skips = gone.flatMap((t) => (t.routineId && t.routineDate ? [[t.routineId, t.routineDate]] : []));
    const occ = parseOccurrenceId(id);
    if (occ && gone.length === 0) skips.push([occ.routineId, occ.date]);
    return {
      ...s,
      tasks: s.tasks.filter((t) => !ids.has(t.id)),
      routines: s.routines.map((r) => {
        const dates = skips.filter(([rid, d]) => rid === r.id && !r.skips.includes(d)).map(([, d]) => d);
        return dates.length ? touch({ ...r, skips: [...r.skips, ...dates] }) : r;
      }),
      timers: s.timers.filter((t) => !ids.has(t.taskId)),
      deleted: gone.length ? tombstone(s, ...gone.map((t) => t.id)) : s.deleted,
    };
  });
}

export function logSession(id: string, session: Session) {
  setState((s) => mapTask(s, id, (t) => ({ ...t, sessions: [...t.sessions, { ...session, at: Date.now() }] })));
}

export function logTime(id: string, minutes: number, end = Date.now()) {
  logSession(id, { start: end - minutes * 60_000, end });
}

export function startTimer(id: string) {
  setState((s) => {
    if (s.timers.some((t) => t.taskId === id)) return s;
    const next = materialize(s, id);
    return { ...next, timers: [...next.timers, { taskId: id, start: Date.now() }] };
  });
}

export function stopTimer(id: string) {
  setState((s) => stopTimers(s, (taskId) => taskId === id, Date.now()));
}

export function stopAllTimers() {
  setState((s) => stopTimers(s, () => true, Date.now()));
}

export function addComment(taskId: string, text: string) {
  const comment = { id: uid(), text, at: Date.now() };
  setState((s) => mapTask(s, taskId, (t) => ({ ...t, comments: [...t.comments, comment] })));
}

export function deleteComment(taskId: string, commentId: string) {
  setState((s) => ({
    ...mapTask(s, taskId, (t) => ({ ...t, comments: t.comments.filter((c) => c.id !== commentId) })),
    deleted: tombstone(s, commentId),
  }));
}

export function addTag(name: string) {
  const id = uid();
  setState((s) => ({
    ...s,
    tags: [...s.tags, { id, name, color: nextColor(s.tags.map((t) => t.color)), updatedAt: Date.now() }],
  }));
  return id;
}

export function ensureTags(names: string[]) {
  const ids = names.map((name) => {
    const existing = getState().tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    return existing ? existing.id : addTag(name);
  });
  return [...new Set(ids)];
}

export function updateTag(id: string, patch: Partial<Tag>) {
  setState((s) => ({ ...s, tags: s.tags.map((t) => (t.id === id ? touch({ ...t, ...patch }) : t)) }));
}

export function deleteTag(id: string) {
  const strip = <T extends { tagIds: string[]; updatedAt: number }>(x: T): T =>
    x.tagIds.includes(id) ? touch({ ...x, tagIds: x.tagIds.filter((t) => t !== id) }) : x;
  setState((s) => ({
    ...s,
    tags: s.tags.filter((t) => t.id !== id),
    tasks: s.tasks.map(strip),
    routines: s.routines.map(strip),
    deleted: tombstone(s, id),
  }));
}

export function addType(name: string) {
  const id = uid();
  setState((s) => ({ ...s, types: [...s.types, { id, name, updatedAt: Date.now() }] }));
  return id;
}

export function ensureType(name: string) {
  const existing = findType(getState().types, name);
  return existing ? existing.id : addType(name.trim());
}

export function updateType(id: string, patch: Partial<TaskType>) {
  setState((s) => ({ ...s, types: s.types.map((t) => (t.id === id ? touch({ ...t, ...patch }) : t)) }));
}

export function deleteType(id: string) {
  const strip = <T extends { typeId: string | null; updatedAt: number }>(x: T): T =>
    x.typeId === id ? touch({ ...x, typeId: null }) : x;
  setState((s) => ({
    ...s,
    types: s.types.filter((t) => t.id !== id),
    tasks: s.tasks.map(strip),
    routines: s.routines.map(strip),
    deleted: tombstone(s, id),
  }));
}

export function addMode(name: string, color?: string) {
  const id = uid();
  setState((s) => ({
    ...s,
    modes: [...s.modes, { id, name, color: color ?? nextColor(s.modes.map((m) => m.color)), updatedAt: Date.now() }],
  }));
  return id;
}

export function updateMode(id: string, patch: Partial<TimeMode>) {
  setState((s) => ({ ...s, modes: s.modes.map((m) => (m.id === id ? touch({ ...m, ...patch }) : m)) }));
}

export function deleteMode(id: string) {
  const strip = <T extends { modeIds: string[]; updatedAt: number }>(x: T): T =>
    x.modeIds.includes(id) ? touch({ ...x, modeIds: x.modeIds.filter((m) => m !== id) }) : x;
  const unpaint = (d: ModeDay): ModeDay =>
    d.spans.some((sp) => sp.modeId === id) ? touch({ ...d, spans: tidy(d.spans.filter((sp) => sp.modeId !== id)) }) : d;
  setState((s) => ({
    ...s,
    modes: s.modes.filter((m) => m.id !== id),
    modeWeek: s.modeWeek.map(unpaint),
    modeDays: s.modeDays.map(unpaint),
    tasks: s.tasks.map(strip),
    routines: s.routines.map(strip),
    deleted: tombstone(s, id),
  }));
}

export function paintWeek(weekdays: number[], start: number, end: number, modeId: string | null) {
  setState((s) => {
    let changed = false;
    const modeWeek = s.modeWeek.map((d, i) => {
      if (!weekdays.includes(i)) return d;
      const spans = paint(d.spans, start, end, modeId);
      if (sameSpans(spans, d.spans)) return d;
      changed = true;
      return touch({ ...d, spans });
    });
    return changed ? { ...s, modeWeek } : s;
  });
}

export function paintDates(dates: DateKey[], start: number, end: number, modeId: string | null) {
  setState((s) => {
    const { modeDays, removed } = paintOverrides(s, dates, start, end, modeId);
    if (modeDays === s.modeDays) return s;
    return { ...s, modeDays, deleted: removed.length ? tombstone(s, ...removed) : s.deleted };
  });
}

export function resetDates(dates: DateKey[]) {
  setState((s) => {
    const gone = s.modeDays.filter((d) => dates.includes(d.id)).map((d) => d.id);
    if (!gone.length) return s;
    return { ...s, modeDays: s.modeDays.filter((d) => !gone.includes(d.id)), deleted: tombstone(s, ...gone) };
  });
}

export function addRoutine(fields: Partial<Routine> & { title: string }) {
  const now = Date.now();
  const routine: Routine = {
    id: uid(),
    notes: '',
    tagIds: [],
    typeId: null,
    modeIds: [],
    repeat: { type: 'daily', interval: 1 },
    startDate: todayKey(),
    start: null,
    end: null,
    estimate: null,
    asPlanned: false,
    active: true,
    skips: [],
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
  setState((s) => ({ ...s, routines: [...s.routines, routine] }));
  return routine.id;
}

export function updateRoutine(id: string, patch: Partial<Routine>) {
  setState((s) => {
    const before = s.routines.find((r) => r.id === id);
    const { asPlanned } = patch;
    const flipped = before !== undefined && asPlanned !== undefined && asPlanned !== before.asPlanned;
    return {
      ...s,
      routines: s.routines.map((r) => (r.id === id ? touch({ ...r, ...patch }) : r)),
      tasks: flipped
        ? s.tasks.map((t) =>
            t.routineId === id && !t.done && t.asPlanned !== asPlanned ? touch({ ...t, asPlanned }) : t,
          )
        : s.tasks,
    };
  });
}

export function deleteRoutine(id: string) {
  setState((s) => ({
    ...s,
    routines: s.routines.filter((r) => r.id !== id),
    tasks: s.tasks.map((t) => (t.routineId === id ? touch({ ...t, routineId: null, routineDate: null }) : t)),
    deleted: tombstone(s, id),
  }));
}

export function updateSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}
