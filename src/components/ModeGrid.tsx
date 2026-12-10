import { useEffect, useRef, useState } from 'react';
import type { ModeSpan, TimeMode } from '../types';
import { formatClock } from '../lib/dates';
import { modeStyle } from '../lib/colors';
import './modes.css';

export interface GridColumn {
  key: string;
  label: React.ReactNode;
  spans: ModeSpan[];
  today?: boolean;
  changed?: boolean;
  extra?: React.ReactNode;
}

interface Props {
  columns: GridColumn[];
  modes: TimeMode[];
  brush: TimeMode | null;
  disabled?: boolean;
  onPaint: (cols: number[], start: number, end: number) => void;
}

interface Point {
  col: number;
  minute: number;
}

interface Range {
  cols: number[];
  start: number;
  end: number;
}

const DAY = 1440;
const SNAP = 15;
const HOURS = Array.from({ length: 12 }, (_, i) => i * 2);

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const pct = (minutes: number) => `${(minutes / DAY) * 100}%`;
const cell = (m: number) => clamp(Math.floor(m / SNAP) * SNAP, 0, DAY - SNAP);

function cols(a: Point, b: Point) {
  const from = Math.min(a.col, b.col);
  return Array.from({ length: Math.abs(a.col - b.col) + 1 }, (_, i) => from + i);
}

function dragRange(a: Point, b: Point): Range {
  let start = Math.round(Math.min(a.minute, b.minute) / SNAP) * SNAP;
  let end = Math.round(Math.max(a.minute, b.minute) / SNAP) * SNAP;
  if (end - start < SNAP) {
    end = Math.min(DAY, start + SNAP);
    start = end - SNAP;
  }
  return { cols: cols(a, b), start, end };
}

function tapRange(a: Point, b: Point): Range {
  return {
    cols: cols(a, b),
    start: Math.min(cell(a.minute), cell(b.minute)),
    end: Math.max(cell(a.minute), cell(b.minute)) + SNAP,
  };
}

export function ModeGrid({ columns, modes, brush, disabled, onPaint }: Props) {
  const colsRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number; from: Point; moved: boolean; touch: boolean } | null>(
    null,
  );
  const [drag, setDrag] = useState<Range | null>(null);
  const [anchor, setAnchor] = useState<Point | null>(null);
  const byId = new Map(modes.map((m) => [m.id, m]));

  useEffect(() => {
    if (!anchor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAnchor(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anchor]);

  function pointAt(e: { clientX: number; clientY: number }): Point {
    const rect = colsRef.current!.getBoundingClientRect();
    return {
      col: clamp(Math.floor(((e.clientX - rect.left) / rect.width) * columns.length), 0, columns.length - 1),
      minute: clamp(((e.clientY - rect.top) / rect.height) * DAY, 0, DAY),
    };
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    pointer.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from: pointAt(e),
      moved: false,
      touch: e.pointerType === 'touch',
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return;
      p.moved = true;
      if (p.touch) return;
      colsRef.current!.setPointerCapture(e.pointerId);
      setAnchor(null);
    }
    if (!p.touch) setDrag(dragRange(p.from, pointAt(e)));
  }

  function onPointerUp(e: React.PointerEvent) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    setDrag(null);
    if (p.moved) {
      if (p.touch) return;
      const r = dragRange(p.from, pointAt(e));
      onPaint(r.cols, r.start, r.end);
      return;
    }
    const here = pointAt(e);
    if (!anchor) return setAnchor(here);
    const r = tapRange(anchor, here);
    setAnchor(null);
    onPaint(r.cols, r.start, r.end);
  }

  function onPointerCancel() {
    pointer.current = null;
    setDrag(null);
  }

  const hint = disabled
    ? 'Add a mode first, then paint it here.'
    : anchor
      ? 'Now click where it ends. Esc cancels.'
      : `Drag to ${brush ? `paint ${brush.name}` : 'erase'}, or click where it starts and then where it ends.`;
  const handlers = disabled ? {} : { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };

  return (
    <div className="mode-grid" style={{ '--cols': columns.length } as React.CSSProperties}>
      <div className="mg-head">
        <div />
        {columns.map((c) => (
          <div key={c.key} className={'mg-day' + (c.today ? ' is-today' : '') + (c.changed ? ' is-changed' : '')}>
            {c.label}
            {c.extra}
          </div>
        ))}
      </div>
      <div className="mg-body">
        <div className="mg-hours" aria-hidden>
          {HOURS.map((h) => (
            <span key={h} style={{ top: pct(h * 60) }}>
              {h}:00
            </span>
          ))}
        </div>
        <div
          className={'mg-cols' + (drag ? ' is-dragging' : '') + (disabled ? ' is-disabled' : '')}
          ref={colsRef}
          {...handlers}
        >
          {columns.map((c, i) => (
            <div key={c.key} className="mg-col">
              {c.spans.map((s) => {
                const mode = byId.get(s.modeId);
                if (!mode) return null;
                const when = `${formatClock(s.start)}–${formatClock(s.end)}`;
                return (
                  <div
                    key={s.start}
                    className={'mg-span' + (s.end - s.start < 45 ? ' is-short' : '')}
                    style={{ ...modeStyle(mode.color), top: pct(s.start), height: pct(s.end - s.start) }}
                    title={`${mode.name} ${when}`}
                  >
                    <span className="mg-name">{mode.name}</span>
                    {s.end - s.start >= 120 && <span className="mg-time">{when}</span>}
                  </div>
                );
              })}
              {drag?.cols.includes(i) && (
                <div
                  className={'mg-ghost' + (brush ? '' : ' is-eraser')}
                  style={{
                    ...(brush ? modeStyle(brush.color) : {}),
                    top: pct(drag.start),
                    height: pct(drag.end - drag.start),
                  }}
                >
                  {i === drag.cols[0] && (
                    <span>
                      {formatClock(drag.start)}–{formatClock(drag.end)}
                    </span>
                  )}
                </div>
              )}
              {anchor?.col === i && (
                <div
                  className="mg-anchor"
                  style={{
                    ...(brush ? modeStyle(brush.color) : {}),
                    top: pct(cell(anchor.minute)),
                    height: pct(SNAP),
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <p className="mg-hint" aria-live="polite">
        {hint}
      </p>
    </div>
  );
}
