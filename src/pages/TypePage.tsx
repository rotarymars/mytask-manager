import { useState } from 'react';
import type { TaskType } from '../types';
import { useAppState } from '../store';
import { deleteType, updateType } from '../actions';
import { navigate } from '../hooks/useRoute';
import { formatDuration, formatShort, toKey } from '../lib/dates';
import { completedWithTime, describeEstimate, summarize } from '../lib/stats';
import { TaskList } from '../components/TaskList';
import { TagList } from '../components/TagList';

function TypeHeader({ type }: { type: TaskType }) {
  const [name, setName] = useState(type.name);
  const [confirm, setConfirm] = useState(false);

  function rename() {
    const n = name.trim();
    if (n && n !== type.name) updateType(type.id, { name: n });
    else setName(type.name);
  }

  return (
    <header className="page-head tag-head">
      <input
        className="type-title"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={rename}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        aria-label="Type name"
        size={Math.max(name.length, 3)}
      />
      <button
        className="btn btn-danger"
        onClick={() => {
          if (!confirm) return setConfirm(true);
          deleteType(type.id);
          navigate('/stats');
        }}
      >
        {confirm ? 'Click again to delete' : 'Delete type'}
      </button>
      {confirm && <p className="hint">Tasks keep their time, they just lose this type.</p>}
      <p className="page-sub type-sub">
        Every finished task of this type with tracked time counts toward these numbers.
      </p>
    </header>
  );
}

export function TypePage({ id }: { id: string }) {
  const state = useAppState();
  const type = state.types.find((t) => t.id === id);
  if (!type) {
    return (
      <div className="page">
        <p className="empty plain">This type doesn't exist anymore.</p>
      </div>
    );
  }

  const ofType = state.tasks.filter((t) => t.typeId === type.id);
  const done = completedWithTime(ofType).sort((a, b) => (b.task.doneAt ?? 0) - (a.task.doneAt ?? 0));
  const summary = summarize(done);
  const recent = done.slice(0, 15);
  const longest = Math.max(...recent.map((r) => r.minutes), 1);
  const open = ofType
    .filter((t) => !t.done)
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.createdAt - b.createdAt);

  return (
    <div className="page">
      <TypeHeader key={type.id} type={type} />
      <dl className="figures">
        <div>
          <dt>Finished with time</dt>
          <dd>{summary.count}</dd>
        </div>
        <div>
          <dt>Average</dt>
          <dd>{summary.count ? formatDuration(summary.avg) : '–'}</dd>
        </div>
        <div>
          <dt>Median</dt>
          <dd>{summary.count ? formatDuration(summary.median) : '–'}</dd>
        </div>
        <div>
          <dt>Compared to estimates</dt>
          <dd>{describeEstimate(summary.estimateRatio) || '–'}</dd>
        </div>
      </dl>

      <section className="stats-section">
        <h2 className="section-title">Recent</h2>
        {recent.length === 0 ? (
          <p className="empty plain">
            Nothing finished with tracked time yet. Use the timer or log time on a task of this type, and its time shows
            up here when you check it off.
          </p>
        ) : (
          <table className="stats-table history">
            <tbody>
              {recent.map(({ task, minutes }) => (
                <tr key={task.id}>
                  <td className="muted">{formatShort(toKey(new Date(task.doneAt!)))}</td>
                  <th scope="row">{task.title}</th>
                  <td className="history-label">
                    <TagList tags={state.tags.filter((t) => task.tagIds.includes(t.id))} />
                  </td>
                  <td className="bar-col">
                    <div className="bar-cell">
                      <span className="avg">{formatDuration(minutes)}</span>
                      <span className="bar-track" aria-hidden>
                        <span className="bar" style={{ width: `${(minutes / longest) * 100}%` }} />
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="stats-section">
        <h2 className="section-title">Open tasks</h2>
        <div className="sheet">
          <TaskList tasks={open} showDate empty="No open tasks of this type." />
        </div>
      </section>
    </div>
  );
}
