import { describe, expect, it } from 'vitest';
import type { TimeMode } from '../types';
import { parseQuickAdd } from './quickAdd';

describe('parseQuickAdd', () => {
  it('leaves plain titles alone', () => {
    expect(parseQuickAdd('  Call the bank ')).toEqual({
      title: 'Call the bank',
      tags: [],
      type: null,
      modeIds: [],
      deadline: null,
      estimate: null,
      start: null,
      end: null,
    });
  });

  it('pulls out tags and an estimate', () => {
    expect(parseQuickAdd('Write report #work #Work #writing 1h30m')).toMatchObject({
      title: 'Write report',
      tags: ['work', 'writing'],
      estimate: 90,
    });
    expect(parseQuickAdd('Stretch ~15m').estimate).toBe(15);
    expect(parseQuickAdd('Read 1.5h').estimate).toBe(90);
  });

  it('picks up a type, keeping the last one given', () => {
    expect(parseQuickAdd('Chapter 3 exercises #math /problem-set 45m')).toMatchObject({
      title: 'Chapter 3 exercises',
      tags: ['math'],
      type: 'problem-set',
      estimate: 45,
    });
    expect(parseQuickAdd('Notes /essay /reading').type).toBe('reading');
  });

  it('reserves a time range', () => {
    expect(parseQuickAdd('Deep work 9:00-11:30')).toMatchObject({ title: 'Deep work', start: 540, end: 690 });
    expect(parseQuickAdd('Gym from @18-19')).toMatchObject({ title: 'Gym', start: 1080, end: 1140 });
  });

  it('uses the estimate to end a block that only has a start', () => {
    expect(parseQuickAdd('Call Sam at 14:00')).toMatchObject({ title: 'Call Sam', start: 840, end: 870 });
    expect(parseQuickAdd('Lunch @12 45m')).toMatchObject({ title: 'Lunch', start: 720, end: 765, estimate: 45 });
  });

  it('keeps things that only look similar', () => {
    expect(parseQuickAdd('Fix bug #123').title).toBe('Fix bug #123');
    expect(parseQuickAdd('Read pages 9-17').title).toBe('Read pages 9-17');
    expect(parseQuickAdd('Read chapter 45').title).toBe('Read chapter 45');
    expect(parseQuickAdd('Plan 25:00').title).toBe('Plan 25:00');
    expect(parseQuickAdd('Swap 10:00-9:00').title).toBe('Swap 10:00-9:00');
    expect(parseQuickAdd('Read pages 10/20').title).toBe('Read pages 10/20');
    expect(parseQuickAdd('Lunch w/ Sam').title).toBe('Lunch w/ Sam');
    expect(parseQuickAdd('Ship part /2')).toMatchObject({ title: 'Ship part /2', type: null });
    expect(parseQuickAdd('Plan /--')).toMatchObject({ title: 'Plan /--', type: null });
  });

  it('does not throw away a title made only of syntax', () => {
    expect(parseQuickAdd('#work 30m')).toMatchObject({ title: '#work 30m', tags: [], estimate: null });
    expect(parseQuickAdd('/reading')).toMatchObject({ title: '/reading', type: null });
  });
});

describe('deadlines in quick add', () => {
  const today = '2026-12-10';

  it.each([
    ['Essay !fri', '2026-12-11'],
    ['Essay !thurs', '2026-12-17'],
    ['Essay !today', '2026-12-10'],
    ['Essay !tomorrow', '2026-12-11'],
    ['Essay !12/24', '2026-12-24'],
    ['Essay !1/5', '2027-01-05'],
    ['Essay !2027-02-01', '2027-02-01'],
    ['Essay due !monday', '2026-12-14'],
  ])('reads %s', (input, deadline) => {
    expect(parseQuickAdd(input, today)).toMatchObject({ title: 'Essay', deadline });
  });

  it('leaves other exclamation marks in the title', () => {
    expect(parseQuickAdd('Hooray !wow', today)).toMatchObject({ title: 'Hooray !wow', deadline: null });
    expect(parseQuickAdd('Fix !2/30', today)).toMatchObject({ title: 'Fix !2/30', deadline: null });
    expect(parseQuickAdd('Why !!', today).title).toBe('Why !!');
  });
});

describe('modes in quick add', () => {
  const modes: TimeMode[] = [
    { id: 't', name: 'On the train', color: '#82cfff', updatedAt: 0 },
    { id: 'f', name: 'Free', color: '#9be36d', updatedAt: 0 },
  ];

  it('picks up modes it knows by any word of their name', () => {
    expect(parseQuickAdd('Flashcards @train @free @Train', '2026-12-10', modes)).toMatchObject({
      title: 'Flashcards',
      modeIds: ['t', 'f'],
    });
  });

  it('keeps unknown names and times in their place', () => {
    expect(parseQuickAdd('Email @sam', '2026-12-10', modes)).toMatchObject({ title: 'Email @sam', modeIds: [] });
    expect(parseQuickAdd('Gym @18 @free', '2026-12-10', modes)).toMatchObject({
      title: 'Gym',
      start: 1080,
      modeIds: ['f'],
    });
  });
});
