import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DateKey } from '../types';
import { useAppState } from '../store';
import { dnd, openTask } from '../ui';
import { addDays, formatShort, parseKey, startOfWeek } from '../lib/dates';
import { tasksForDay } from '../lib/routines';
import { tagStyle } from '../lib/colors';
import { useToday } from '../hooks/useToday';
import { Timeline } from '../components/Timeline';

const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

export function WeekPage({ date }: { date: DateKey }) {
  const state = useAppState();
  const today = useToday();
  const first = startOfWeek(date, state.settings.weekStart);
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const byDay = new Map(days.map((d) => [d, tasksForDay(state, d, today)]));
  const all = [...byDay.values()].flat();
  const thisWeek = startOfWeek(today, state.settings.weekStart);

  function header(day: DateKey) {
    const open = (byDay.get(day) ?? []).filter((t) => !t.done);
    const ids = new Set(open.map((t) => t.id));
    const loose = open.filter((t) => t.start === null && !(t.parentId && ids.has(t.parentId)));
    return (
      <>
        <a className="week-day" href={`#/day/${day}`}>
          <span>{dayName.format(parseKey(day))}</span>
          <strong>{parseKey(day).getDate()}</strong>
        </a>
        <div className="week-loose">
          {loose.map((t) => {
            const tag = state.tags.find((x) => t.tagIds.includes(x.id));
            return (
              <button
                key={t.id}
                className="week-chip"
                style={tagStyle(tag?.color ?? '#c9d1d6')}
                draggable
                onDragStart={(e) => {
                  dnd.taskId = t.id;
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', t.title);
                }}
                onDragEnd={() => {
                  dnd.taskId = null;
                }}
                onClick={() => openTask(t.id)}
                title={t.title}
              >
                {t.title}
              </button>
            );
          })}
        </div>
      </>
    );
  }

  return (
    <div className="page page-wide week">
      <header className="page-head day-head">
        <div>
          <h1>Week</h1>
          <p className="page-sub">
            {formatShort(days[0])} – {formatShort(days[6])}
          </p>
        </div>
        <nav className="day-nav" aria-label="Change week">
          <a className="icon-btn" href={`#/week/${addDays(first, -7)}`} aria-label="Previous week">
            <ChevronLeft size={18} />
          </a>
          <a className={'btn' + (first === thisWeek ? ' is-current' : '')} href="#/week">
            This week
          </a>
          <a className="icon-btn" href={`#/week/${addDays(first, 7)}`} aria-label="Next week">
            <ChevronRight size={18} />
          </a>
        </nav>
      </header>
      <Timeline key={first} days={days} tasks={all} header={header} />
    </div>
  );
}
