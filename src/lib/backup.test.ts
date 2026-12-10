import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import type { AppState } from '../types';
import { finished, makeTask } from '../test/factories';
import { backupJson, backupZip, commentsCsv, parseBackup, tasksCsv } from './backup';
import { emptyState, normalizeState } from './normalize';

const state: AppState = normalizeState({
  ...emptyState(),
  tags: [{ id: 'w', name: 'writing', color: '#ffe45e', updatedAt: 3 }],
  types: [{ id: 'e', name: 'Essay', updatedAt: 3 }],
  modes: [
    { id: 't', name: 'On the train', color: '#82cfff', updatedAt: 3 },
    { id: 'f', name: 'Free', color: '#9be36d', updatedAt: 3 },
  ],
  tasks: [
    finished(45, {
      title: 'Draft, then "edit"',
      tagIds: ['w'],
      typeId: 'e',
      modeIds: ['t', 'f'],
      notes: 'line one\nline two',
      date: '2026-12-10',
      deadline: '2026-12-12',
      comments: [{ id: 'c1', text: 'Cut the second half', at: Date.UTC(2026, 11, 10, 15, 30) }],
    }),
    makeTask({ title: 'Plan the week', date: '2026-12-11', start: 540, end: 600, estimate: 60 }),
  ],
});

describe('backups', () => {
  it('round-trips through a zip file', () => {
    const backup = parseBackup(backupZip(state));
    expect(backup.state).toEqual(state);
    expect(backup.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('reads the json export and plain saved data', () => {
    expect(parseBackup(strToU8(backupJson(state))).state).toEqual(state);
    expect(parseBackup(strToU8(JSON.stringify(state))).state).toEqual(state);
  });

  it('explains what is wrong with other files', () => {
    expect(() => parseBackup(strToU8('hello'))).toThrow('not a backup');
    expect(() => parseBackup(strToU8('{"name": "something else"}'))).toThrow('not a backup');
    expect(() => parseBackup(zipSync({ 'notes.txt': strToU8('hi') }))).toThrow('no data.json');
  });

  it('writes tasks as a spreadsheet', () => {
    const csv = tasksCsv(state);
    const lines = csv.split('\r\n');
    expect(csv.startsWith('﻿id,parent_id,title,')).toBe(true);
    expect(lines[1]).toContain(',"Draft, then ""edit""",2026-12-10,2026-12-12,,,,45,yes,');
    expect(lines[1]).toContain(',Essay,writing,On the train; Free,,"line one\nline two"');
    expect(lines[2]).toContain(',Plan the week,2026-12-11,,09:00,10:00,60,0,no,');
  });

  it('writes comments as a spreadsheet', () => {
    const lines = commentsCsv(state).split('\r\n');
    expect(lines[0]).toBe('﻿task_id,task,date,written_at,comment');
    expect(lines[1]).toMatch(/,"Draft, then ""edit""",2026-12-10,2026-12-10T15:30:00.000Z,Cut the second half$/);
    expect(lines).toHaveLength(3);
  });
});
