import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './quickAdd';

describe('parseQuickAdd', () => {
  it('leaves plain titles alone', () => {
    expect(parseQuickAdd('  Call the bank ')).toEqual({
      title: 'Call the bank',
      tags: [],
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
  });

  it('does not throw away a title made only of syntax', () => {
    expect(parseQuickAdd('#work 30m')).toMatchObject({ title: '#work 30m', tags: [], estimate: null });
  });
});
