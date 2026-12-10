import { useEffect, useRef, useState } from 'react';
import type { DateKey, Tag, Task } from '../types';
import { useAppState } from '../store';
import { dnd, newTask, openTask } from '../ui';
import { scheduleTask, updateTask } from '../actions';
import { formatClock, todayKey } from '../lib/dates';
import { layoutBlocks } from '../lib/layout';
import { modeStyle, tagStyle } from '../lib/colors';
import { spansOn } from '../lib/modes';
import { useNow } from '../hooks/useNow';
import { typicalMinutes } from '../lib/stats';
import './timeline.css';

interface Props {
  days: DateKey[];
  tasks: Task[];
  header?: (day: DateKey) => React.ReactNode;
}

type Block = Task & { start: number; end: number };

type Drag =
  | { kind: 'create'; day: number; anchor: number; current: number }
  | { kind: 'move'; id: string; day: number; start: number; duration: number; offset: number }
  | { kind: 'resize'; id: string; day: number; start: number; end: number };

interface Ghost {
  day: number;
  start: number;
  end: number;
  title: string;
}

const SNAP = 15;
const NEUTRAL = '#c9d1d6';

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const snap = (m: number) => Math.round(m / SNAP) * SNAP;

function blockColor(task: Task, tags: Tag[]) {
  const tag = tags.find((t) => task.tagIds.includes(t.id));
  return tag ? tag.color : NEUTRAL;
}

function plannedLength(task: Task, all: Task[]) {
  if (task.start !== null && task.end !== null) return task.end - task.start;
  if (task.estimate) return task.estimate;
  const typical = typicalMinutes(all, task);
  return typical ? Math.max(SNAP, snap(typical.avg)) : 30;
}

export function Timeline({ days, tasks, header }: Props) {
  const state = useAppState();
  const { tags, tasks: allTasks, settings, modes } = state;
  const modeById = new Map(modes.map((m) => [m.id, m]));
  const now = useNow(60_000);
  const scrollRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ drag: Drag; x: number; y: number; moved: boolean; id: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [drop, setDrop] = useState<Ghost | null>(null);
  const dropLength = useRef<{ id: string; length: number } | null>(null);

  const reserved = tasks.filter((t) => t.start !== null && t.end !== null);
  const startHour = Math.min(settings.dayStart, ...reserved.map((t) => Math.floor(t.start! / 60)));
  const endHour = Math.max(settings.dayEnd, ...reserved.map((t) => Math.ceil(t.end! / 60)));
  const first = startHour * 60;
  const last = endHour * 60;
  const total = last - first;
  const today = todayKey();
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const pct = (minutes: number) => `${((minutes - first) / total) * 100}%`;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const d = new Date();
    const focus = days.includes(todayKey()) ? d.getHours() * 60 + d.getMinutes() - 60 : 8 * 60;
    const grid = el.querySelector<HTMLElement>('.tl-grid')!;
    const head = el.querySelector<HTMLElement>('.tl-head');
    el.scrollTop =
      grid.offsetTop - (head?.offsetHeight ?? 0) + (Math.max(0, focus - first) / total) * grid.offsetHeight;
  }, []);

  function slotAt(e: { clientX: number; clientY: number }) {
    const rect = colsRef.current!.getBoundingClientRect();
    const day = clamp(Math.floor(((e.clientX - rect.left) / rect.width) * days.length), 0, days.length - 1);
    return { day, minute: first + ((e.clientY - rect.top) / rect.height) * total };
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const blockEl = target.closest<HTMLElement>('[data-block]');
    const { day, minute } = slotAt(e);
    let d: Drag;
    if (blockEl) {
      const task = tasks.find((t) => t.id === blockEl.dataset.block);
      if (!task || task.start === null || task.end === null) return;
      d = target.closest('[data-resize]')
        ? { kind: 'resize', id: task.id, day, start: task.start, end: task.end }
        : {
            kind: 'move',
            id: task.id,
            day,
            start: task.start,
            duration: task.end - task.start,
            offset: minute - task.start,
          };
    } else {
      const at = clamp(Math.floor(minute / 30) * 30, first, last - 30);
      d = { kind: 'create', day, anchor: at, current: at + 30 };
    }
    pointer.current = { drag: d, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  }

  function onPointerMove(e: React.PointerEvent) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return;
      p.moved = true;
      if (e.pointerType === 'touch') return;
      colsRef.current!.setPointerCapture(e.pointerId);
      if (p.drag.kind === 'create') {
        const anchor = clamp(snap(slotAt({ clientX: p.x, clientY: p.y }).minute), first, last);
        p.drag = { ...p.drag, anchor };
      }
    }
    if (e.pointerType === 'touch') return;
    const { day, minute } = slotAt(e);
    const d = p.drag;
    if (d.kind === 'create') p.drag = { ...d, current: clamp(snap(minute), first, last) };
    else if (d.kind === 'move') p.drag = { ...d, day, start: clamp(snap(minute - d.offset), first, last - d.duration) };
    else p.drag = { ...d, end: clamp(snap(minute), d.start + SNAP, last) };
    setDrag(p.drag);
  }

  function onPointerUp(e: React.PointerEvent) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    setDrag(null);
    const d = p.drag;
    if (!p.moved) {
      if (d.kind === 'create') newTask({ date: days[d.day], start: d.anchor, end: d.current });
      return;
    }
    if (e.pointerType === 'touch') return;
    if (d.kind === 'create') {
      const start = Math.min(d.anchor, d.current);
      const end = Math.max(d.anchor, d.current);
      newTask({ date: days[d.day], start, end: Math.max(end, start + SNAP) });
    } else if (d.kind === 'move') {
      scheduleTask(d.id, days[d.day], d.start, d.start + d.duration);
    } else {
      updateTask(d.id, { end: d.end });
    }
  }

  function onPointerCancel() {
    pointer.current = null;
    setDrag(null);
  }

  function onDragOver(e: React.DragEvent) {
    const task = dnd.taskId ? tasks.find((t) => t.id === dnd.taskId) : undefined;
    if (!task) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropLength.current?.id !== task.id) {
      dropLength.current = { id: task.id, length: Math.min(plannedLength(task, allTasks), total) };
    }
    const { length } = dropLength.current;
    const { day, minute } = slotAt(e);
    const start = clamp(Math.floor(minute / SNAP) * SNAP, first, last - length);
    if (drop?.day !== day || drop.start !== start) setDrop({ day, start, end: start + length, title: task.title });
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    if (drop && dnd.taskId) scheduleTask(dnd.taskId, days[drop.day], drop.start, drop.end);
    dnd.taskId = null;
    setDrop(null);
  }

  function blocksFor(dayIndex: number) {
    const day = days[dayIndex];
    const list: Block[] = [];
    for (const t of tasks) {
      if (drag && drag.kind !== 'create' && t.id === drag.id) {
        if (drag.day !== dayIndex) continue;
        list.push(
          drag.kind === 'move'
            ? { ...t, start: drag.start, end: drag.start + drag.duration }
            : { ...t, start: drag.start, end: drag.end },
        );
      } else if (t.date === day && t.start !== null && t.end !== null && t.end > first && t.start < last) {
        list.push(t as Block);
      }
    }
    return list;
  }

  const ghosts: Ghost[] = [];
  if (drop) ghosts.push(drop);
  if (drag?.kind === 'create') {
    const start = Math.min(drag.anchor, drag.current);
    ghosts.push({ day: drag.day, start, end: Math.max(drag.anchor, drag.current, start + SNAP), title: 'New task' });
  }

  const nowDate = new Date(now);
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

  return (
    <div
      className={
        'timeline' +
        (drag ? ' is-dragging' : '') +
        (days.length > 1 ? ' is-multi' : '') +
        (modes.length > 0 ? ' has-modes' : '')
      }
      ref={scrollRef}
    >
      {header && (
        <div className="tl-head">
          <div className="tl-corner" />
          {days.map((day) => (
            <div key={day} className={'tl-head-day' + (day === today ? ' is-today' : '')}>
              {header(day)}
            </div>
          ))}
        </div>
      )}
      <div className="tl-grid" style={{ '--hours': endHour - startHour } as React.CSSProperties}>
        <div className="tl-hours" aria-hidden>
          {hours.map((h) => (
            <span key={h} style={{ top: pct(h * 60) }}>
              {h}:00
            </span>
          ))}
        </div>
        <div
          className="tl-cols"
          ref={colsRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onDragOver={onDragOver}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(null);
          }}
          onDrop={onDrop}
        >
          {days.map((day, dayIndex) => (
            <div key={day} className={'tl-day' + (day === today ? ' is-today' : '')}>
              {spansOn(state, day).map((s) => {
                const mode = modeById.get(s.modeId);
                const top = Math.max(s.start, first);
                const bottom = Math.min(s.end, last);
                if (!mode || bottom <= top) return null;
                return (
                  <div
                    key={s.start}
                    className="tl-mode"
                    style={{ ...modeStyle(mode.color), top: pct(top), height: `${((bottom - top) / total) * 100}%` }}
                  >
                    {bottom - top >= 30 && <span>{mode.name}</span>}
                  </div>
                );
              })}
              {layoutBlocks(blocksFor(dayIndex)).map(({ item, lane, lanes }) => {
                const top = Math.max(item.start, first);
                const bottom = Math.min(item.end, last);
                const active = drag && drag.kind !== 'create' && drag.id === item.id;
                return (
                  <button
                    key={item.id}
                    data-block={item.id}
                    className={
                      'tl-block' +
                      (item.done ? ' is-done' : '') +
                      (bottom - top < 40 ? ' is-short' : '') +
                      (active ? ' is-active' : '')
                    }
                    style={{
                      ...tagStyle(blockColor(item, tags)),
                      top: pct(top),
                      height: `${((bottom - top) / total) * 100}%`,
                      left: `calc(var(--strip) + (100% - var(--strip)) * ${lane / lanes})`,
                      width: `calc((100% - var(--strip)) / ${lanes})`,
                    }}
                    onClick={() => openTask(item.id)}
                  >
                    <span className="tl-block-title">{item.title}</span>
                    <span className="tl-block-time">
                      {formatClock(item.start)}–{formatClock(item.end)}
                    </span>
                    {!item.done && <span className="tl-resize" data-resize aria-hidden />}
                  </button>
                );
              })}
              {ghosts
                .filter((g) => g.day === dayIndex)
                .map((g) => (
                  <div
                    key="ghost"
                    className="tl-ghost"
                    style={{ top: pct(g.start), height: `${((g.end - g.start) / total) * 100}%` }}
                  >
                    <span className="tl-block-title">{g.title}</span>
                    <span className="tl-block-time">
                      {formatClock(g.start)}–{formatClock(g.end)}
                    </span>
                  </div>
                ))}
              {day === today && nowMinutes >= first && nowMinutes <= last && (
                <div className="tl-now" style={{ top: pct(nowMinutes) }} aria-hidden />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
