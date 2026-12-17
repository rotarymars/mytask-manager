import { useMemo, useState } from 'react';
import type { Tag } from '../types';
import { useAppState } from '../store';
import { formatDuration, formatTracked } from '../lib/dates';
import { completedWithTime, describeEstimate, groupBy, summarize, trackedBetween } from '../lib/stats';
import { timeByTag, type TagTime as TagTimeData } from '../lib/tagTime';
import { StatsTable, type Row } from '../components/StatsTable';
import { TagTimeTable } from '../components/TagTimeTable';
import { TypeLabel } from '../components/TypeLabel';

const RANGES = [
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: 'all', label: 'All time', days: null },
] as const;

type RangeId = (typeof RANGES)[number]['id'];

function TagTime({ data, tags }: { data: TagTimeData; tags: Tag[] }) {
  return (
    <section className="stats-section">
      <h2 className="section-title">Time by tag</h2>
      <TagTimeTable data={data} tags={tags} empty="Nothing tracked or finished in this period." />
      <p className="stats-note">
        <a href="#/stats/tags">See time by tag for a day, week or month</a>
      </p>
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

    const tagTime = timeByTag(
      state.tasks,
      state.tags.map((t) => t.id),
      since ?? 0,
      now,
    );

    return {
      overall: summarize(done),
      doneCount: finished.length,
      tracked,
      typeRows,
      untyped,
      quietTypes,
      routineRows,
      tagTime,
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
      <TagTime data={data.tagTime} tags={state.tags} />
    </div>
  );
}
