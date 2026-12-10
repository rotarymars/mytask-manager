import { useState } from 'react';
import type { Tag } from '../types';
import { useAppState } from '../store';
import { deleteTag, updateTag } from '../actions';
import { navigate } from '../hooks/useRoute';
import { TAG_COLORS, tagStyle } from '../lib/colors';
import { formatDuration, formatShort, toKey } from '../lib/dates';
import { completedWithTime, describeEstimate, summarize } from '../lib/stats';
import { TaskList } from '../components/TaskList';

function TagHeader({ tag }: { tag: Tag }) {
  const [name, setName] = useState(tag.name);
  const [confirm, setConfirm] = useState(false);

  function rename() {
    const n = name.trim();
    if (n && n !== tag.name) updateTag(tag.id, { name: n });
    else setName(tag.name);
  }

  return (
    <header className="page-head tag-head" style={tagStyle(tag.color)}>
      <input
        className="tag-title"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={rename}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        aria-label="Tag name"
        size={Math.max(name.length, 3)}
      />
      <div className="tag-tools">
        <div className="swatches" role="radiogroup" aria-label="Color">
          {TAG_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={tag.color === c}
              aria-label={c}
              style={tagStyle(c)}
              onClick={() => updateTag(tag.id, { color: c })}
            />
          ))}
        </div>
        <button
          className="btn btn-danger"
          onClick={() => {
            if (!confirm) return setConfirm(true);
            deleteTag(tag.id);
            navigate('/stats');
          }}
        >
          {confirm ? 'Click again to delete' : 'Delete tag'}
        </button>
      </div>
      {confirm && <p className="hint">Tasks keep their time, they just lose this tag.</p>}
    </header>
  );
}

export function TagPage({ id }: { id: string }) {
  const state = useAppState();
  const tag = state.tags.find((t) => t.id === id);
  if (!tag) {
    return (
      <div className="page">
        <p className="empty plain">This tag doesn't exist anymore.</p>
      </div>
    );
  }

  const tagged = state.tasks.filter((t) => t.tagIds.includes(tag.id));
  const done = completedWithTime(tagged).sort((a, b) => (b.task.doneAt ?? 0) - (a.task.doneAt ?? 0));
  const summary = summarize(done);
  const recent = done.slice(0, 15);
  const longest = Math.max(...recent.map((r) => r.minutes), 1);
  const open = tagged
    .filter((t) => !t.done)
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.createdAt - b.createdAt);

  return (
    <div className="page" style={tagStyle(tag.color)}>
      <TagHeader key={tag.id} tag={tag} />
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
          <p className="empty plain">Nothing finished with tracked time yet.</p>
        ) : (
          <table className="stats-table history">
            <tbody>
              {recent.map(({ task, minutes }) => (
                <tr key={task.id}>
                  <td className="muted">{formatShort(toKey(new Date(task.doneAt!)))}</td>
                  <th scope="row">{task.title}</th>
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
          <TaskList tasks={open} showDate empty="No open tasks with this tag." />
        </div>
      </section>
    </div>
  );
}
