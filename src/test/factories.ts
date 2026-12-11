import type { Task } from '../types';

let n = 0;

export function makeTask(fields: Partial<Task> = {}): Task {
  n += 1;
  return {
    id: `t${n}`,
    title: `Task ${n}`,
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
    createdAt: 0,
    updatedAt: 0,
    ...fields,
  };
}

const MIN = 60_000;

export function finished(minutes: number, fields: Partial<Task> = {}, doneAt = 1_000 * MIN): Task {
  return makeTask({ done: true, doneAt, sessions: [{ start: doneAt - minutes * MIN, end: doneAt }], ...fields });
}
