import { describe, expect, it } from 'vitest';
import { endIsByHand, withEnd, withEstimate, withStart } from './reserve';

const blank = { start: '', end: '', estimate: '', endByHand: false };

describe('filling in the reserved time', () => {
  it('fills Until from the start once an estimate is written', () => {
    const d = withEstimate({ ...blank, start: '09:00' }, '1h30');
    expect(d).toMatchObject({ estimate: '1h30', end: '10:30' });
  });

  it('waits for a start time', () => {
    const d = withEstimate(blank, '45m');
    expect(d.end).toBe('');
    expect(withStart(d, '13:15').end).toBe('14:00');
  });

  it('leaves Until alone while the estimate makes no sense', () => {
    const d = { ...blank, start: '09:00', end: '09:45', estimate: '45m' };
    expect(withEstimate(d, '45 mins please').end).toBe('09:45');
    expect(withEstimate(d, '').end).toBe('09:45');
  });

  it("doesn't run past midnight", () => {
    expect(withEstimate({ ...blank, start: '23:30', end: '23:45' }, '1h').end).toBe('');
  });

  it('moves Until along with the start unless it was set by hand', () => {
    const auto = withEstimate({ ...blank, start: '09:00' }, '45m');
    expect(withStart(auto, '10:00').end).toBe('10:45');

    const longer = withEnd(auto, '10:30');
    expect(longer.endByHand).toBe(true);
    expect(withStart(longer, '09:15').end).toBe('10:30');
    expect(withEstimate(longer, '1h').end).toBe('10:00');
    expect(withStart(withEnd(longer, ''), '09:15').end).toBe('10:00');
  });

  it("treats a saved reservation as set by hand when it doesn't match the estimate", () => {
    expect(endIsByHand(540, 585, 45)).toBe(false);
    expect(endIsByHand(540, 630, 45)).toBe(true);
    expect(endIsByHand(540, 630, null)).toBe(true);
    expect(endIsByHand(null, null, 45)).toBe(false);
  });
});
