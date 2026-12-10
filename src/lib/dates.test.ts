import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  formatClock,
  formatDuration,
  formatElapsed,
  isDateKey,
  parseClock,
  parseDuration,
  startOfWeek,
} from './dates';

describe('parseDuration', () => {
  it.each([
    ['45', 45],
    ['45m', 45],
    ['45 min', 45],
    ['2h', 120],
    ['1.5h', 90],
    ['1h30', 90],
    ['1h 30m', 90],
    ['1:05', 65],
  ])('reads %j as %d minutes', (input, minutes) => {
    expect(parseDuration(input)).toBe(minutes);
  });

  it.each(['', 'soon', '45in', '1:5', 'h'])('rejects %j', (input) => {
    expect(parseDuration(input)).toBeNull();
  });
});

describe('formatDuration', () => {
  it('uses hours once past an hour', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(95)).toBe('1h 35m');
    expect(formatDuration(59.7)).toBe('1h');
  });
});

describe('clock times', () => {
  it('parses and formats minutes from midnight', () => {
    expect(parseClock('9:30')).toBe(570);
    expect(parseClock('24:00')).toBe(1440);
    expect(formatClock(570)).toBe('09:30');
    expect(formatClock(1440)).toBe('24:00');
  });

  it.each(['24:30', '12:60', '930', ''])('rejects %j', (input) => {
    expect(parseClock(input)).toBeNull();
  });

  it('formats a running timer', () => {
    expect(formatElapsed(65_000)).toBe('1:05');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
  });
});

describe('date keys', () => {
  it('adds days across months, years and daylight saving changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
  });

  it('counts whole days between keys', () => {
    expect(daysBetween('2026-12-10', '2026-12-10')).toBe(0);
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-11-02', '2026-10-31')).toBe(-2);
  });

  it('finds the start of the week', () => {
    expect(startOfWeek('2026-12-10')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-10', 0)).toBe('2026-12-06');
  });

  it('only accepts real dates', () => {
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('2027-02-29')).toBe(false);
    expect(isDateKey('2026-2-01')).toBe(false);
    expect(isDateKey(20261210)).toBe(false);
  });
});
