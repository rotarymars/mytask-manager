import { useMemo, useState } from 'react';
import type { Tag, Task } from '../types';
import { useAppState } from '../store';
import { formatDuration, formatTracked } from '../lib/dates';
import { completedWithTime, describeEstimate, groupBy, summarize, trackedBetween, trackedByGroup } from '../lib/stats';
import { tagStyle } from '../lib/colors';
import { StatsTable, type Row } from '../components/StatsTable';
import { TypeLabel } from '../components/TypeLabel';

const RANGES = [
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: 'all', label: 'All time', days: null },
] as const;

type RangeId = (typeof RANGES)[number]['id'];

interface TagRow {
  key: string;
  tag: Tag | null;
  done: number;
  ms: number;
}

const tagKeys = (t: Task) => (t.tagIds.length ? t.tagIds : ['']);

function TagLabel({ tag }: { tag: Tag | null }) {
  if (!tag) return <span className="muted">No tag</span>;
  return (
    <a className="tag" href={`#/tags/${tag.id}`} style={tagStyle(tag.color)}>
      {tag.name}
    </a>
  );
}

function TagTime({ rows }: { rows: TagRow[] }) {
  const most = Math.max(...rows.map((r) => r.ms), 1);
  return (
    <section className="stats-section">
      <h2 className="section-title">Time by tag</h2>
      {rows.length === 0 ? (
        <p className="empty plain">Nothing tracked or finished in this period.</p>
      ) : (
        <div className="table-wrap">
          <table className="stats-table tag-time">
            <thead>
              <tr>
                <th scope="col"></th>
                <th scope="col">Done</th>
                <th scope="col" className="bar-col">
                  Time tracked
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, tag, done, ms }) => (
                <tr key={key}>
                  <th scope="row">
                    <TagLabel tag={tag} />
                  </th>
                  <td>{done}</td>
                  <td className="bar-col">
                    <div className="bar-cell">
                      <span className="avg">{formatTracked(ms)}</span>
                      <span className="bar-track" aria-hidden>
                        <span
                          className="bar"
                          style={{ ...(tag ? tagStyle(tag.color) : {}), width: `${(ms / most) * 100}%` }}
                        />
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
    const finished = state.tasks.filter((t) => t.done && t.doneAt !== null && (since === null || t.doneAt >= since));
    const tracked = trackedBetween(state.tasks, since ?? 0, now);

    const byType = groupBy(done, (t) => (t.typeId ? [t.typeId] : []));
    const typeRows: Row[] = state.types
      .filter((type) => byType.has(type.id))
      .map((type) => ({ key: type.id, label: <TypeLabel type={type} />, summary: summarize(byType.get(type.id)!) }))
      .sort((a, b) => b.summary.count - a.summary.count);
    const untyped = done.filter((d) => !d.task.typeId).length;
    const quietTypes = state.types.filter((type) => !byType.has(type.id));

    const byRoutine = groupBy(done, (t) => (t.routineId ? [t.routineId] : []));
    const routineRows: Row[] = [...byRoutine.entries()]
      .map(([id, items]) => ({
        key: id,
        label: state.routines.find((r) => r.id === id)?.title ?? 'Routine',
        summary: summarize(items),
      }))
      .sort((a, b) => b.summary.count - a.summary.count);

    const tagTime = trackedByGroup(state.tasks, tagKeys, since ?? 0, now);
    const tagDone = new Map<string, number>();
    for (const t of finished) for (const key of tagKeys(t)) tagDone.set(key, (tagDone.get(key) ?? 0) + 1);
    const tagRows: TagRow[] = [...new Set([...tagTime.keys(), ...tagDone.keys()])]
      .map((id) => ({
        key: id || 'none',
        tag: state.tags.find((t) => t.id === id) ?? null,
        done: tagDone.get(id) ?? 0,
        ms: tagTime.get(id) ?? 0,
      }))
      .sort((a, b) => b.ms - a.ms || b.done - a.done);

    return {
      overall: summarize(done),
      doneCount: finished.length,
      tracked,
      typeRows,
      untyped,
      quietTypes,
      routineRows,
      tagRows,
    };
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
        caption="By type"
        rows={data.typeRows}
        empty={
          state.types.length
            ? 'Nothing with a type was finished with tracked time in this period.'
            : 'Give tasks a type, like problem set or laundry. Once a few are finished with tracked time, their averages show up here.'
        }
      >
        {data.typeRows.length > 0 && data.untyped > 0 && (
          <p className="stats-note">
            {data.untyped === 1
              ? "1 finished task has no type, so it isn't counted here."
              : `${data.untyped} finished tasks have no type, so they aren't counted here.`}
          </p>
        )}
        {data.typeRows.length > 0 && data.quietTypes.length > 0 && (
          <p className="stats-note quiet-types">
            Nothing finished with tracked time in this period:
            {data.quietTypes.map((type) => (
              <TypeLabel key={type.id} type={type} />
            ))}
          </p>
        )}
      </StatsTable>
      <StatsTable
        caption="By routine"
        rows={data.routineRows}
        empty="No finished routine tasks with tracked time yet."
      />
      <TagTime rows={data.tagRows} />
    </div>
  );
}
