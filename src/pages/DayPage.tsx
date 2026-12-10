import type { DateKey } from '../types';
import { useAppState } from '../store';
import { addTask } from '../actions';
import { formatDate, formatWeekday } from '../lib/dates';
import { QuickAdd } from '../components/QuickAdd';
import { TaskList } from '../components/TaskList';
import { Timeline } from '../components/Timeline';
import type { Task } from '../types';

function byTime(a: Task, b: Task) {
  if (a.start !== null && b.start !== null) return a.start - b.start;
  if (a.start !== null) return -1;
  if (b.start !== null) return 1;
  return a.createdAt - b.createdAt;
}

export function DayPage({ date }: { date: DateKey }) {
  const state = useAppState();
  const tasks = state.tasks.filter((t) => t.date === date);
  const open = tasks.filter((t) => !t.done).sort(byTime);
  const done = tasks.filter((t) => t.done).sort((a, b) => (a.doneAt ?? 0) - (b.doneAt ?? 0));

  return (
    <div className="page page-wide">
      <header className="page-head">
        <h1>{formatWeekday(date)}</h1>
        <p className="page-sub">{formatDate(date)}</p>
      </header>
      <div className="day-columns">
        <div className="sheet">
          <QuickAdd onAdd={(title) => addTask({ title, date })} />
          <TaskList tasks={open} empty="Nothing planned yet." />
          {done.length > 0 && (
            <details className="sheet-section">
              <summary>Completed ({done.length})</summary>
              <TaskList tasks={done} />
            </details>
          )}
        </div>
        <aside className="day-timeline" aria-label="Time blocks">
          <Timeline days={[date]} tasks={tasks} />
        </aside>
      </div>
    </div>
  );
}
