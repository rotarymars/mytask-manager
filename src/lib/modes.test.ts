import { describe, expect, it } from 'vitest';
import type { AppState, ModeSpan, TimeMode } from '../types';
import { emptyState } from './normalize';
import { currentMode, findMode, modeAt, paint, paintOverrides, spansOn, tidy } from './modes';

const span = (start: number, end: number, modeId: string): ModeSpan => ({ start, end, modeId });

function painted(thursday: ModeSpan[], modeDays: AppState['modeDays'] = []) {
  return {
    modeWeek: emptyState().modeWeek.map((d) => (d.id === '4' ? { ...d, spans: thursday } : d)),
    modeDays,
  };
}

describe('paint', () => {
  it('adds a span to an empty day', () => {
    expect(paint([], 420, 480, 't')).toEqual([span(420, 480, 't')]);
  });

  it('cuts into what was there before', () => {
    expect(paint([span(0, 1440, 'f')], 420, 480, 't')).toEqual([
      span(0, 420, 'f'),
      span(420, 480, 't'),
      span(480, 1440, 'f'),
    ]);
  });

  it('erases part of a day', () => {
    expect(paint([span(0, 420, 's'), span(420, 480, 't')], 400, 450, null)).toEqual([
      span(0, 400, 's'),
      span(450, 480, 't'),
    ]);
  });

  it('joins spans of the same mode', () => {
    expect(paint([span(0, 420, 's'), span(480, 600, 's')], 420, 480, 's')).toEqual([span(0, 600, 's')]);
  });
});

describe('tidy', () => {
  it('sorts spans and trims overlaps', () => {
    expect(tidy([span(400, 600, 'f'), span(0, 420, 's'), span(500, 550, 't')])).toEqual([
      span(0, 420, 's'),
      span(420, 600, 'f'),
    ]);
  });
});

describe('spansOn', () => {
  it('uses the weekday unless that date was changed', () => {
    const state = painted([span(0, 420, 's')], [{ id: '2026-12-24', spans: [], updatedAt: 1 }]);
    expect(spansOn(state, '2026-12-10')).toEqual([span(0, 420, 's')]);
    expect(spansOn(state, '2026-12-24')).toEqual([]);
    expect(spansOn(state, '2026-12-11')).toEqual([]);
  });
});

describe('modeAt', () => {
  it('finds the span a minute falls in', () => {
    const spans = [span(0, 420, 's'), span(420, 480, 't')];
    expect(modeAt(spans, 419)?.modeId).toBe('s');
    expect(modeAt(spans, 420)?.modeId).toBe('t');
    expect(modeAt(spans, 480)).toBeUndefined();
  });
});

describe('currentMode', () => {
  it('says which mode it is and until when, carrying on past midnight', () => {
    const friday = [{ id: '2026-12-11', spans: [span(0, 420, 's')], updatedAt: 1 }];
    const state = painted([span(420, 480, 't'), span(1380, 1440, 's')], friday);
    expect(currentMode(state, '2026-12-10', 450)).toEqual({ modeId: 't', until: 480 });
    expect(currentMode(state, '2026-12-10', 1400)).toEqual({ modeId: 's', until: 1860 });
    expect(currentMode(state, '2026-12-10', 600)).toBeNull();
  });
});

describe('paintOverrides', () => {
  it('starts a changed date from its weekday', () => {
    const { modeDays, removed } = paintOverrides(painted([span(0, 420, 's')]), ['2026-12-24'], 540, 600, 'f', 7);
    expect(modeDays).toEqual([{ id: '2026-12-24', spans: [span(0, 420, 's'), span(540, 600, 'f')], updatedAt: 7 }]);
    expect(removed).toEqual([]);
  });

  it('drops the change once the date looks like its weekday again', () => {
    const state = painted([span(0, 420, 's')], [{ id: '2026-12-24', spans: [span(0, 600, 's')], updatedAt: 1 }]);
    const { modeDays, removed } = paintOverrides(state, ['2026-12-24'], 420, 600, null);
    expect(modeDays).toEqual([]);
    expect(removed).toEqual(['2026-12-24']);
  });

  it('leaves dates alone when nothing changes', () => {
    const state = painted([span(0, 420, 's')]);
    expect(paintOverrides(state, ['2026-12-24'], 0, 420, 's').modeDays).toBe(state.modeDays);
  });
});

describe('findMode', () => {
  const modes: TimeMode[] = [
    { id: 's', name: 'Sleeping', color: '#82cfff', updatedAt: 0 },
    { id: 't', name: 'On the train', color: '#73e6d3', updatedAt: 0 },
    { id: 'd', name: 'Busy, at a desk', color: '#ffb65c', updatedAt: 0 },
    { id: 'f', name: 'Free', color: '#9be36d', updatedAt: 0 },
  ];

  it('matches a whole name or the start of a word in it', () => {
    expect(findMode(modes, 'free')?.id).toBe('f');
    expect(findMode(modes, 'on-the-train')?.id).toBe('t');
    expect(findMode(modes, 'train')?.id).toBe('t');
    expect(findMode(modes, 'desk')?.id).toBe('d');
    expect(findMode(modes, 'slee')?.id).toBe('s');
  });

  it('gives up on one letter, unknown words and words that fit two modes', () => {
    expect(findMode(modes, 'f')).toBeUndefined();
    expect(findMode(modes, 'home')).toBeUndefined();
    const more = [...modes, { id: 'r', name: 'Free reading', color: '#ff9ecf', updatedAt: 0 }];
    expect(findMode(more, 'fre')).toBeUndefined();
    expect(findMode(more, 'free')?.id).toBe('f');
  });
});
