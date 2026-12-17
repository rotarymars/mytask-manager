import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DateKey } from '../types';
import { useAppState } from '../store';
import { useToday } from '../hooks/useToday';
import { formatDate, formatShort, formatTracked, formatWeekday, parseKey } from '../lib/dates';
import { periodOf, shiftPeriod, timeByTag, type Period, type PeriodKind } from '../lib/tagTime';
import { TagTimeTable } from '../components/TagTimeTable';

const KINDS: { id: PeriodKind; label: string; current: string; unit: string }[] = [
  { id: 'day', label: 'Day', current: 'Today', unit: 'day' },
  { id: 'week', label: 'Week', current: 'This week', unit: 'week' },
  { id: 'month', label: 'Month', current: 'This month', unit: 'month' },
  { id: 'all', label: 'All time', current: '', unit: '' },
];

const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

function describe(period: Period) {
  const { kind, first, last } = period;
  if (!first || !last) return 'Everything you have tracked so far.';
  if (kind === 'day') return `${formatWeekday(first)}, ${formatDate(first)}`;
  if (kind === 'week') return `${formatShort(first)} – ${formatShort(last)}`;
  return monthFmt.format(parseKey(first));
}

export function TagTimePage() {
  const state = useAppState();
  const today = useToday();
  const [kind, setKind] = useState<PeriodKind>('week');
  const [day, setDay] = useState<DateKey | null>(null);
  const weekStart = state.settings.weekStart;
  const period = periodOf(kind, day ?? today, weekStart);
  const isCurrent = period.first === periodOf(kind, today, weekStart).first;
  const info = KINDS.find((k) => k.id === kind)!;
  const now = Date.now();
  const data = timeByTag(
    state.tasks,
    state.tags.map((t) => t.id),
    period.from,
    period.to,
    state.timers,
    now,
  );
  const future = period.from > now;

  return (
    <div className="page">
      <header className="page-head day-head">
        <div>
          <h1>Time by tag</h1>
          <p className="page-sub">{describe(period)}</p>
        </div>
        {kind !== 'all' && (
          <nav className="day-nav" aria-label={`Change ${info.unit}`}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setDay(shiftPeriod(kind, day ?? today, -1))}
              aria-label={`Previous ${info.unit}`}
            >
              <ChevronLeft size={18} />
            </button>
            <button type="button" className={'btn' + (isCurrent ? ' is-current' : '')} onClick={() => setDay(null)}>
              {info.current}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setDay(shiftPeriod(kind, day ?? today, 1))}
              aria-label={`Next ${info.unit}`}
            >
              <ChevronRight size={18} />
            </button>
          </nav>
        )}
        <div className="segmented tag-time-kinds" role="radiogroup" aria-label="Period">
          {KINDS.map((k) => (
            <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
      </header>

      <dl className="figures">
        <div>
          <dt>Time tracked</dt>
          <dd>{formatTracked(data.total)}</dd>
        </div>
        <div>
          <dt>Tasks with time</dt>
          <dd>{data.tasks}</dd>
        </div>
        <div>
          <dt>Sessions</dt>
          <dd>{data.sessions}</dd>
        </div>
        <div>
          <dt>Tasks done</dt>
          <dd>{data.done}</dd>
        </div>
      </dl>

      <section className="stats-section">
        <TagTimeTable
          data={data}
          tags={state.tags}
          empty={
            future
              ? "This hasn't happened yet."
              : 'Nothing tracked or finished in this period. Time from the timer and from logged sessions shows up here under the tags of its task.'
          }
        />
      </section>
    </div>
  );
}
