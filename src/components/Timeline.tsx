import { useEffect, useRef } from 'react';
import type { DateKey, Tag, Task } from '../types';
import { useAppState } from '../store';
import { openTask } from '../ui';
import { formatClock, todayKey } from '../lib/dates';
import { layoutBlocks } from '../lib/layout';
import { tagStyle } from '../lib/colors';
import { useNow } from '../hooks/useNow';
import './timeline.css';

interface Props {
  days: DateKey[];
  tasks: Task[];
  startHour?: number;
  endHour?: number;
}

type Block = Task & { start: number; end: number };

const NEUTRAL = '#c9d1d6';

function blockColor(task: Task, tags: Tag[]) {
  const tag = tags.find((t) => task.tagIds.includes(t.id));
  return tag ? tag.color : NEUTRAL;
}

export function Timeline({ days, tasks, startHour = 6, endHour = 24 }: Props) {
  const { tags } = useAppState();
  const now = useNow(60_000);
  const scrollRef = useRef<HTMLDivElement>(null);
  const first = startHour * 60;
  const total = (endHour - startHour) * 60;
  const today = todayKey();
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const pct = (minutes: number) => `${((minutes - first) / total) * 100}%`;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const d = new Date();
    const focus = days.includes(todayKey()) ? d.getHours() * 60 + d.getMinutes() - 60 : 8 * 60;
    el.scrollTop = (Math.max(0, focus - first) / total) * el.scrollHeight;
  }, []);

  const nowDate = new Date(now);
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

  return (
    <div className="timeline" ref={scrollRef}>
      <div className="tl-grid" style={{ '--hours': endHour - startHour } as React.CSSProperties}>
        <div className="tl-hours" aria-hidden>
          {hours.map((h) => (
            <span key={h} style={{ top: pct(h * 60) }}>
              {h}:00
            </span>
          ))}
        </div>
        {days.map((day) => {
          const blocks = tasks.filter(
            (t): t is Block =>
              t.date === day && t.start !== null && t.end !== null && t.end > first && t.start < endHour * 60,
          );
          return (
            <div key={day} className={'tl-day' + (day === today ? ' is-today' : '')}>
              {layoutBlocks(blocks).map(({ item, lane, lanes }) => {
                const top = Math.max(item.start, first);
                const bottom = Math.min(item.end, endHour * 60);
                return (
                  <button
                    key={item.id}
                    className={'tl-block' + (item.done ? ' is-done' : '') + (bottom - top < 40 ? ' is-short' : '')}
                    style={{
                      ...tagStyle(blockColor(item, tags)),
                      top: pct(top),
                      height: `${((bottom - top) / total) * 100}%`,
                      left: `${(lane / lanes) * 100}%`,
                      width: `${100 / lanes}%`,
                    }}
                    onClick={() => openTask(item.id)}
                  >
                    <span className="tl-block-title">{item.title}</span>
                    <span className="tl-block-time">
                      {formatClock(item.start)}–{formatClock(item.end)}
                    </span>
                  </button>
                );
              })}
              {day === today && nowMinutes >= first && nowMinutes <= endHour * 60 && (
                <div className="tl-now" style={{ top: pct(nowMinutes) }} aria-hidden />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
