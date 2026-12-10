import { Plus } from 'lucide-react';
import { useAppState } from '../store';
import { newRoutine, openRoutine } from '../ui';
import { updateRoutine } from '../actions';
import { addDays, formatClock, formatDate, formatDuration } from '../lib/dates';
import { describeRepeat, nextOccurrence } from '../lib/routines';
import { useToday } from '../hooks/useToday';
import { TagList } from '../components/TagList';

export function RoutinesPage() {
  const state = useAppState();
  const today = useToday();
  const routines = [...state.routines].sort((a, b) => Number(b.active) - Number(a.active) || a.createdAt - b.createdAt);

  function when(date: string | null) {
    if (!date) return 'No upcoming days';
    if (date === today) return 'Today';
    if (date === addDays(today, 1)) return 'Tomorrow';
    return formatDate(date);
  }

  return (
    <div className="page">
      <header className="page-head with-action">
        <div>
          <h1>Routines</h1>
          <p className="page-sub">Tasks that come back on their own. Each one shows up on the days it repeats.</p>
        </div>
        <button className="btn btn-primary" onClick={newRoutine}>
          <Plus size={16} aria-hidden /> New routine
        </button>
      </header>
      <div className="sheet">
        {routines.length === 0 && (
          <p className="empty">No routines yet. Add one for anything you do every day, every week or every month.</p>
        )}
        <ul className="task-list">
          {routines.map((r) => (
            <li key={r.id} className={'task routine' + (r.active ? '' : ' is-paused')}>
              <label className="check" title={r.active ? 'Pause routine' : 'Resume routine'}>
                <input
                  type="checkbox"
                  className="switch"
                  checked={r.active}
                  onChange={(e) => updateRoutine(r.id, { active: e.target.checked })}
                  aria-label={r.active ? 'Pause routine' : 'Resume routine'}
                />
              </label>
              <button className="task-title" onClick={() => openRoutine(r.id)}>
                <span className="task-text">
                  <span className="title-text">{r.title}</span>
                  <span className="task-notes">
                    {describeRepeat(r.repeat, state.settings.weekStart)}
                    {r.start !== null && r.end !== null && `, ${formatClock(r.start)}–${formatClock(r.end)}`}
                    {r.estimate ? `, about ${formatDuration(r.estimate)}` : ''}
                  </span>
                </span>
              </button>
              <TagList
                tags={state.tags.filter((t) => r.tagIds.includes(t.id))}
                type={state.types.find((t) => t.id === r.typeId)}
                modes={state.modes.filter((m) => r.modeIds.includes(m.id))}
              />
              <span className="task-meta">{r.active ? when(nextOccurrence(r, today)) : 'Paused'}</span>
              <span />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
