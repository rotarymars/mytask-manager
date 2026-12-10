import { describe, expect, it } from 'vitest';
import { layoutBlocks } from './layout';

const block = (id: string, start: number, end: number) => ({ id, start, end });

function lanes(items: ReturnType<typeof block>[]) {
  return Object.fromEntries(layoutBlocks(items).map((p) => [p.item.id, [p.lane, p.lanes]]));
}

describe('layoutBlocks', () => {
  it('keeps back-to-back blocks full width', () => {
    expect(lanes([block('a', 60, 120), block('b', 120, 180)])).toEqual({ a: [0, 1], b: [0, 1] });
  });

  it('puts overlapping blocks side by side and reuses free lanes', () => {
    expect(lanes([block('a', 60, 180), block('b', 90, 150), block('c', 150, 200), block('d', 200, 230)])).toEqual({
      a: [0, 2],
      b: [1, 2],
      c: [1, 2],
      d: [0, 1],
    });
  });
});
