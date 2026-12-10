import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DateKey, Task } from '../types';
import { useAppState } from '../store';
import { moveTasks } from '../actions';
import {
  addDays,
  byDeadline,
  dayBounds,
  formatClock,
  formatDate,
  formatDuration,
  formatTracked,
  formatWeekday,
} from '../lib/dates';
import { plannedMinutes, trackedBetween } from '../lib/stats';
import { tasksForDay } from '../lib/routines';
import { currentMode } from '../lib/modes';
import { modeStyle } from '../lib/colors';
import { useToday } from '../hooks/useToday';
import { useNow } from '../hooks/useNow';
import { QuickAdd } from '../components/QuickAdd';
import { TaskList } from '../components/TaskList';
import { Timeline } from '../components/Timeline';
import { PlanBar } from '../components/PlanBar';

function byTime(a: Task, b: Task) {
  if (a.start !== null && b.start !== null) return a.start - b.start;
  if (a.start !== null) return -1;
  if (b.start !== null) return 1;
  return byDeadline(a, b) || a.createdAt - b.createdAt;
}

export function DayPage({ date }: { date: DateKey }) {
  const state = useAppState();
  const today = useToday();
  const hasModes = state.modes.length > 0;
  const now = useNow(30_000, state.timers.length > 0 || (date === today && hasModes));
  const tasks = tasksForDay(state, date, today);
  const open = tasks.filter((t) => !t.done).sort(byTime);
  const done = tasks.filter((t) => t.done).sort((a, b) => (a.doneAt ?? 0) - (b.doneAt ?? 0));
  const overdue =
    date === today
      ? state.tasks
          .filter((t) => !t.done && t.date !== null && t.date < today)
          .sort((a, b) => a.date!.localeCompare(b.date!))
      : [];
  const dueSoon =
    date === today
      ? state.tasks
          .filter(
            (t) =>
              !t.done && t.deadline !== null && t.deadline <= addDays(today, 2) && (t.date === null || t.date > today),
          )
          .sort(byDeadline)
      : [];

  const [from, to] = dayBounds(date);
  const planned = open.reduce((sum, t) => sum + plannedMinutes(t), 0);
  const tracked = trackedBetween(state.tasks, from, to, state.timers, now);
  const clock = new Date(now);
  const current = date === today ? currentMode(state, date, clock.getHours() * 60 + clock.getMinutes()) : null;
  const currentName = current && state.modes.find((m) => m.id === current.modeId);
  const relative =
    date === today
      ? 'Today'
      : date === addDays(today, 1)
        ? 'Tomorrow'
        : date === addDays(today, -1)
          ? 'Yesterday'
          : null;

  return (
    <div className="page page-wide">
      <header className="page-head day-head">
        <div>
          <h1>{formatWeekday(date)}</h1>
          <p className="page-sub">
            {formatDate(date)}
            {relative && date !== today && <span className="relative">{relative}</span>}
          </p>
        </div>
        <nav className="day-nav" aria-label="Change day">
          <a className="icon-btn" href={`#/day/${addDays(date, -1)}`} aria-label="Previous day">
            <ChevronLeft size={18} />
          </a>
          <a className={'btn' + (date === today ? ' is-current' : '')} href="#/today">
            Today
          </a>
          <a className="icon-btn" href={`#/day/${addDays(date, 1)}`} aria-label="Next day">
            <ChevronRight size={18} />
          </a>
        </nav>
        <dl className="day-summary">
          <div>
            <dt>Done</dt>
            <dd>
              {done.length} of {tasks.length}
            </dd>
          </div>
          <div>
            <dt>Planned</dt>
            <dd>{formatDuration(planned)}</dd>
          </div>
          <div>
            <dt>Tracked</dt>
            <dd>{formatTracked(tracked)}</dd>
          </div>
          {current && currentName && (
            <div className="now-mode" style={modeStyle(currentName.color)}>
              <dt>Now</dt>
              <dd>
                {currentName.name}{' '}
                <span className="now-until">
                  until {current.until === 1440 ? 'midnight' : formatClock(current.until % 1440)}
                </span>
              </dd>
            </div>
          )}
        </dl>
      </header>
      <div className="day-columns">
        <div className="sheet">
          <QuickAdd date={date} />
          {overdue.length > 0 && (
            <section>
              <h2 className="sheet-heading">
                Overdue
                <button
                  className="link-btn"
                  onClick={() =>
                    moveTasks(
                      overdue.map((t) => t.id),
                      today,
                    )
                  }
                >
                  Move all to today
                </button>
              </h2>
              <TaskList tasks={overdue} showDate />
            </section>
          )}
          {dueSoon.length > 0 && (
            <section>
              <h2 className="sheet-heading">
                Due soon
                <button
                  className="link-btn"
                  onClick={() =>
                    moveTasks(
                      dueSoon.map((t) => t.id),
                      today,
                    )
                  }
                >
                  Do them today
                </button>
              </h2>
              <TaskList tasks={dueSoon} showDate />
            </section>
          )}
          {(overdue.length > 0 || dueSoon.length > 0) && (
            <h2 className="sheet-heading">{relative ?? formatDate(date)}</h2>
          )}
          <TaskList
            tasks={open}
            empty="Nothing planned yet. Add a task above or drag on the timeline to reserve time."
          />
          {done.length > 0 && (
            <details className="sheet-section">
              <summary>Completed ({done.length})</summary>
              <TaskList tasks={done} />
            </details>
          )}
        </div>
        <aside className="day-timeline" aria-label="Time blocks">
          {hasModes && date >= today && <PlanBar key={`plan-${date}`} date={date} today={today} />}
          <Timeline key={date} days={[date]} tasks={tasks} />
        </aside>
      </div>
    </div>
  );
}
