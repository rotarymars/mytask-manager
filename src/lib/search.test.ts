import { describe, expect, it } from 'vitest';
import type { AppState } from '../types';
import { makeTask } from '../test/factories';
import { emptyState } from './normalize';
import { excerpt, fold, marks, parseQuery, searchRoutines, searchTasks } from './search';

describe('fold', () => {
  it('ignores case, accents and full-width letters but keeps Japanese as it is', () => {
    expect(fold('Café ÉCOLE')).toBe('cafe ecole');
    expect(fold('ＭＡＴＨ２')).toBe('math2');
    expect(fold('がっこう')).toBe('がっこう');
  });
});

describe('parseQuery', () => {
  it('pulls out filters and leaves the words', () => {
    expect(parseQuery('#Math /problem_set @train is:done Essay  draft')).toEqual({
      words: ['essay', 'draft'],
      tags: ['math'],
      types: ['problem-set'],
      modes: ['train'],
      done: true,
    });
  });

  it('treats numbers after # or / as plain words', () => {
    expect(parseQuery('#123 /2 @18')).toMatchObject({ words: ['#123', '/2', '@18'], tags: [], types: [], modes: [] });
  });
});

const state: AppState = {
  ...emptyState(),
  tags: [
    { id: 'm', name: 'math', color: '#ff9b85', updatedAt: 0 },
    { id: 'l', name: 'life', color: '#9be36d', updatedAt: 0 },
  ],
  types: [{ id: 'p', name: 'Problem set', updatedAt: 0 }],
  modes: [{ id: 't', name: 'On the train', color: '#82cfff', updatedAt: 0 }],
  tasks: [
    makeTask({ id: 'title', title: 'Chapter 3 exercises', tagIds: ['m'], typeId: 'p', date: '2026-12-12' }),
    makeTask({
      id: 'notes',
      title: 'Ask Sam',
      notes: 'About the exercises on page 40, the ones with the long proofs that nobody could finish in class',
      modeIds: ['t'],
    }),
    makeTask({ id: 'comment', title: 'Lab report', comments: [{ id: 'c', text: 'Redo exercises 4 to 6', at: 1 }] }),
    makeTask({ id: 'done', title: 'Old exercises', tagIds: ['m'], done: true, doneAt: 5 }),
    makeTask({ id: 'life', title: 'Laundry', tagIds: ['l'] }),
  ],
  routines: [
    {
      id: 'r',
      title: 'Morning exercises',
      notes: '',
      tagIds: ['l'],
      typeId: null,
      modeIds: [],
      repeat: { type: 'daily', interval: 1 },
      startDate: '2026-12-01',
      start: null,
      end: null,
      estimate: null,
      asPlanned: false,
      active: true,
      skips: [],
      createdAt: 0,
      updatedAt: 0,
    },
  ],
};

const ids = (q: string) => searchTasks(state, parseQuery(q)).map((h) => h.item.id);

describe('searchTasks', () => {
  it('finds words in titles first, then notes and comments, with finished tasks after open ones', () => {
    expect(ids('exercises')).toEqual(['title', 'done', 'notes', 'comment']);
  });

  it('needs every word somewhere in the task', () => {
    expect(ids('exercise math')).toEqual(['title', 'done']);
    expect(ids('exercises laundry')).toEqual([]);
  });

  it('filters by tag, type, mode and whether it is done', () => {
    expect(ids('#math')).toEqual(['title', 'done']);
    expect(ids('#ma is:open')).toEqual(['title']);
    expect(ids('/problem')).toEqual(['title']);
    expect(ids('@train')).toEqual(['notes']);
    expect(ids('is:done')).toEqual(['done']);
  });

  it('gives a snippet of where the word was found outside the title', () => {
    const hits = searchTasks(state, parseQuery('proofs'));
    expect(hits[0].snippet).toBe('…on page 40, the ones with the long proofs that nobody could finish in class');
    expect(searchTasks(state, parseQuery('redo'))[0]).toMatchObject({
      snippet: 'Redo exercises 4 to 6',
      inComment: true,
    });
    expect(searchTasks(state, parseQuery('chapter'))[0].snippet).toBeNull();
  });
});

describe('searchRoutines', () => {
  it('finds routines unless asking for open or done tasks', () => {
    expect(searchRoutines(state, parseQuery('exercises')).map((h) => h.item.id)).toEqual(['r']);
    expect(searchRoutines(state, parseQuery('exercises is:open'))).toEqual([]);
  });
});

describe('marks', () => {
  it('splits text around every match, ignoring case and accents', () => {
    expect(marks('Café, then more café', ['cafe'])).toEqual([
      { text: 'Café', hit: true },
      { text: ', then more ', hit: false },
      { text: 'café', hit: true },
    ]);
    expect(marks('abc', ['ab', 'bc'])).toEqual([{ text: 'abc', hit: true }]);
    expect(marks('plain', [])).toEqual([{ text: 'plain', hit: false }]);
  });

  it('cuts a window around a word', () => {
    expect(excerpt('short note', 'note')).toBe('short note');
    expect(excerpt('short note', 'zzz')).toBeNull();
  });
});
