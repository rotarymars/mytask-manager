import { useMemo, useState } from 'react';
import type { Tag } from '../types';
import { useAppState } from '../store';
import { formatDuration, formatTracked } from '../lib/dates';
import { completedWithTime, describeEstimate, groupBy, summarize, trackedBetween, type Summary } from '../lib/stats';
import { tagStyle } from '../lib/colors';

const RANGES = [
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: 'all', label: 'All time', days: null },
] as const;

type RangeId = (typeof RANGES)[number]['id'];

interface Row {
  key: string;
  label: React.ReactNode;
  summary: Summary;
  color?: string;
}

function StatsTable({ rows, caption, empty }: { rows: Row[]; caption: string; empty: string }) {
  const longest = Math.max(...rows.map((r) => r.summary.avg), 1);
  return (
    <section className="stats-section">
      <h2 className="section-title">{caption}</h2>
      {rows.length === 0 ? (
        <p className="empty plain">{empty}</p>
      ) : (
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th scope="col"></th>
                <th scope="col">Done</th>
                <th scope="col" className="bar-col">
                  Average
                </th>
                <th scope="col">Median</th>
                <th scope="col">Range</th>
                <th scope="col">Total</th>
                <th scope="col">Estimates</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, label, summary: s, color }) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  <td>{s.count}</td>
                  <td className="bar-col">
                    <div className="bar-cell">
                      <span className="avg">{formatDuration(s.avg)}</span>
                      <span className="bar-track" aria-hidden>
                        <span
                          className="bar"
                          style={{ ...(color ? tagStyle(color) : {}), width: `${(s.avg / longest) * 100}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td>{formatDuration(s.median)}</td>
                  <td className="muted">
                    {formatDuration(s.min)}–{formatDuration(s.max)}
                  </td>
                  <td>{formatDuration(s.total)}</td>
                  <td className="muted">{describeEstimate(s.estimateRatio) || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TagLabel({ tag }: { tag: Tag | null }) {
  if (!tag) return <span className="muted">No tag</span>;
  return (
    <a className="tag" href={`#/tags/${tag.id}`} style={tagStyle(tag.color)}>
      {tag.name}
    </a>
  );
}

export function StatsPage() {
  const state = useAppState();
  const [range, setRange] = useState<RangeId>('30');
  const days = RANGES.find((r) => r.id === range)!.days;

  const data = useMemo(() => {
    const now = Date.now();
    const since = days === null ? null : now - days * 86_400_000;
    const done = completedWithTime(state.tasks, since);
    const doneCount = state.tasks.filter(
      (t) => t.done && t.doneAt !== null && (since === null || t.doneAt >= since),
    ).length;
    const tracked = trackedBetween(state.tasks, since ?? 0, now);

    const byTag = groupBy(done, (t) => (t.tagIds.length ? t.tagIds : ['']));
    const tagRows: Row[] = [...byTag.entries()]
      .map(([id, items]) => {
        const tag = state.tags.find((t) => t.id === id) ?? null;
        return { key: id || 'none', label: <TagLabel tag={tag} />, summary: summarize(items), color: tag?.color };
      })
      .sort((a, b) => b.summary.total - a.summary.total);

    const byRoutine = groupBy(done, (t) => (t.routineId ? [t.routineId] : []));
    const routineRows: Row[] = [...byRoutine.entries()]
      .map(([id, items]) => ({
        key: id,
        label: state.routines.find((r) => r.id === id)?.title ?? 'Routine',
        summary: summarize(items),
      }))
      .sort((a, b) => b.summary.count - a.summary.count);

    return { overall: summarize(done), doneCount, tracked, tagRows, routineRows };
  }, [state, days]);

  return (
    <div className="page">
      <header className="page-head with-action">
        <div>
          <h1>Stats</h1>
          <p className="page-sub">How long things actually take, based on the time you tracked.</p>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Period">
          {RANGES.map((r) => (
            <button key={r.id} type="button" role="radio" aria-checked={range === r.id} onClick={() => setRange(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
      </header>

      <dl className="figures">
        <div>
          <dt>Tasks done</dt>
          <dd>{data.doneCount}</dd>
        </div>
        <div>
          <dt>Time tracked</dt>
          <dd>{formatTracked(data.tracked)}</dd>
        </div>
        <div>
          <dt>Average per task</dt>
          <dd>{data.overall.count ? formatDuration(data.overall.avg) : '–'}</dd>
        </div>
        <div>
          <dt>Compared to estimates</dt>
          <dd>{describeEstimate(data.overall.estimateRatio) || '–'}</dd>
        </div>
      </dl>

      <StatsTable
        caption="By tag"
        rows={data.tagRows}
        empty="Finish a task with tracked time to see how long each kind of task takes. Start the timer on a task, or log time in its editor."
      />
      <StatsTable
        caption="By routine"
        rows={data.routineRows}
        empty="No finished routine tasks with tracked time yet."
      />
    </div>
  );
}
