import { formatClock, parseClock, parseDuration } from './dates';

export interface TimeFields {
  start: string;
  end: string;
  estimate: string;
  endByHand: boolean;
}

function endAfter(start: string, estimate: string): string | null {
  const from = parseClock(start);
  const minutes = parseDuration(estimate);
  if (from === null || !minutes) return null;
  return from + minutes < 24 * 60 ? formatClock(from + minutes) : '';
}

export function withEstimate<T extends TimeFields>(d: T, estimate: string): T {
  const end = endAfter(d.start, estimate);
  return end === null ? { ...d, estimate } : { ...d, estimate, end, endByHand: false };
}

export function withStart<T extends TimeFields>(d: T, start: string): T {
  const end = d.endByHand && d.end ? null : endAfter(start, d.estimate);
  return end === null ? { ...d, start } : { ...d, start, end };
}

export function withEnd<T extends TimeFields>(d: T, end: string): T {
  return { ...d, end, endByHand: end !== '' };
}

export function endIsByHand(start: number | null, end: number | null, estimate: number | null) {
  return start !== null && end !== null && end - start !== estimate;
}
