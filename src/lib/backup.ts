import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { AppState } from '../types';
import { normalizeState } from './normalize';
import { formatClock, toKey } from './dates';
import { trackedMs } from './stats';

type Cell = string | number | null | undefined;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const iso = (ts: number | null) => (ts ? new Date(ts).toISOString() : '');

export function backupJson(state: AppState) {
  return JSON.stringify({ app: 'mytask', format: 1, exportedAt: new Date().toISOString(), data: state }, null, 2);
}

function csv(rows: Cell[][]) {
  const cell = (v: Cell) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function tasksCsv(state: AppState) {
  const tagNames = new Map(state.tags.map((t) => [t.id, t.name]));
  const typeNames = new Map(state.types.map((t) => [t.id, t.name]));
  const modeNames = new Map(state.modes.map((m) => [m.id, m.name]));
  const routineNames = new Map(state.routines.map((r) => [r.id, r.title]));
  const rows: Cell[][] = [
    [
      'id',
      'parent_id',
      'title',
      'date',
      'deadline',
      'start',
      'end',
      'estimate_min',
      'tracked_min',
      'done',
      'done_at',
      'type',
      'tags',
      'modes',
      'routine',
      'notes',
    ],
  ];
  for (const t of state.tasks) {
    rows.push([
      t.id,
      t.parentId,
      t.title,
      t.date,
      t.deadline,
      t.start !== null ? formatClock(t.start) : '',
      t.end !== null ? formatClock(t.end) : '',
      t.estimate,
      Math.round(trackedMs(t) / 6000) / 10,
      t.done ? 'yes' : 'no',
      iso(t.doneAt),
      t.typeId ? typeNames.get(t.typeId) : '',
      t.tagIds.map((id) => tagNames.get(id)).join(' '),
      t.modeIds.map((id) => modeNames.get(id)).join('; '),
      t.routineId ? routineNames.get(t.routineId) : '',
      t.notes,
    ]);
  }
  return csv(rows);
}

export function sessionsCsv(state: AppState) {
  const tagNames = new Map(state.tags.map((t) => [t.id, t.name]));
  const typeNames = new Map(state.types.map((t) => [t.id, t.name]));
  const rows: Cell[][] = [['task_id', 'task', 'type', 'tags', 'date', 'start', 'end', 'minutes']];
  for (const t of state.tasks) {
    for (const s of t.sessions) {
      rows.push([
        t.id,
        t.title,
        t.typeId ? typeNames.get(t.typeId) : '',
        t.tagIds.map((id) => tagNames.get(id)).join(' '),
        toKey(new Date(s.start)),
        iso(s.start),
        iso(s.end),
        Math.round((s.end - s.start) / 6000) / 10,
      ]);
    }
  }
  return csv(rows);
}

export function commentsCsv(state: AppState) {
  const rows: Cell[][] = [['task_id', 'task', 'date', 'written_at', 'comment']];
  for (const t of state.tasks) {
    for (const c of t.comments) rows.push([t.id, t.title, toKey(new Date(c.at)), iso(c.at), c.text]);
  }
  return csv(rows);
}

export function backupZip(state: AppState) {
  return zipSync(
    {
      'data.json': strToU8(backupJson(state)),
      'tasks.csv': strToU8(tasksCsv(state)),
      'sessions.csv': strToU8(sessionsCsv(state)),
      'comments.csv': strToU8(commentsCsv(state)),
    },
    { level: 6 },
  );
}

export interface Backup {
  state: AppState;
  exportedAt: string | null;
}

export function parseBackup(bytes: Uint8Array): Backup {
  let text: string;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(bytes, { filter: (f) => f.name.endsWith('data.json') });
    } catch {
      throw new Error('This zip file could not be opened.');
    }
    const name = Object.keys(files).find((n) => n.endsWith('data.json'));
    if (!name) throw new Error('There is no data.json inside this zip file.');
    text = strFromU8(files[name]);
  } else {
    text = strFromU8(bytes);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new Error('This file is not a backup from this app.');
  }
  const wrapper = isObj(raw) && isObj(raw.data) ? raw : null;
  const data = wrapper ? wrapper.data : raw;
  if (!isObj(data) || !['tasks', 'tags', 'routines'].some((k) => Array.isArray(data[k]))) {
    throw new Error('This file is not a backup from this app.');
  }
  return {
    state: normalizeState(data),
    exportedAt: wrapper && typeof wrapper.exportedAt === 'string' ? wrapper.exportedAt : null,
  };
}

export async function readBackup(file: File) {
  return parseBackup(new Uint8Array(await file.arrayBuffer()));
}

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
