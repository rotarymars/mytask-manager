import { useState } from 'react';
import { ChevronLeft, ChevronRight, Eraser } from 'lucide-react';
import type { DateKey, ModeDay, TimeMode } from '../types';
import { useAppState } from '../store';
import { addMode, deleteMode, paintDates, paintWeek, resetDates, updateMode } from '../actions';
import { TAG_COLORS, modeStyle, tagStyle } from '../lib/colors';
import { addDays, formatDate, formatDuration, formatShort, parseClock, parseKey, startOfWeek } from '../lib/dates';
import { spansOn } from '../lib/modes';
import { WEEKDAYS } from '../lib/routines';
import { useToday } from '../hooks/useToday';
import { ModeGrid, type GridColumn } from '../components/ModeGrid';

const STARTERS = [
  ['Sleeping', '#c7aeff'],
  ['On the train', '#82cfff'],
  ['Free', '#9be36d'],
  ['Busy at a desk', '#ffb65c'],
] as const;

function weeklyMinutes(week: ModeDay[], modeId: string) {
  return week.reduce((sum, d) => sum + d.spans.reduce((a, s) => a + (s.modeId === modeId ? s.end - s.start : 0), 0), 0);
}

function ModeSettings({ mode, week, onDelete }: { mode: TimeMode; week: ModeDay[]; onDelete: () => void }) {
  const [name, setName] = useState(mode.name);
  const [confirm, setConfirm] = useState(false);
  const minutes = weeklyMinutes(week, mode.id);

  function rename() {
    const n = name.trim();
    if (n && n !== mode.name) updateMode(mode.id, { name: n });
    else setName(mode.name);
  }

  return (
    <div className="mode-settings" style={modeStyle(mode.color)}>
      <input
        className="mode-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={rename}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        aria-label="Mode name"
        size={Math.max(name.length, 4)}
      />
      <div className="swatches" role="radiogroup" aria-label="Color">
        {TAG_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={mode.color === c}
            aria-label={c}
            style={tagStyle(c)}
            onClick={() => updateMode(mode.id, { color: c })}
          />
        ))}
      </div>
      <span className="muted">{minutes ? `${formatDuration(minutes)} a week` : 'Not painted yet'}</span>
      <button
        type="button"
        className="btn btn-danger"
        onClick={() => {
          if (!confirm) return setConfirm(true);
          deleteMode(mode.id);
          onDelete();
        }}
      >
        {confirm ? 'Click again to delete' : 'Delete mode'}
      </button>
      {confirm && <p className="hint">Its time is cleared from your week, and tasks stop using it.</p>}
    </div>
  );
}

interface FormProps {
  brush: TimeMode | null;
  days: string[];
  onPaint: (cols: number[], start: number, end: number, nextDay?: boolean) => void;
}

function ModeForm({ brush, days, onPaint }: FormProps) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [picked, setPicked] = useState(() => days.map((_, i) => i));
  const start = parseClock(from);
  const end = parseClock(to);
  const ready = start !== null && end !== null && picked.length > 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    if (end > start) return onPaint(picked, start, end);
    onPaint(picked, start, 24 * 60);
    if (end > 0) onPaint(picked, 0, end, true);
  }

  return (
    <form className="mode-form" onSubmit={submit}>
      <span className="mode-form-lead">Or type the times:</span>
      <label>
        From
        <input type="time" step={300} value={from} onChange={(e) => setFrom(e.target.value)} />
      </label>
      <label>
        to
        <input type="time" step={300} value={to} onChange={(e) => setTo(e.target.value)} />
      </label>
      <div className="weekdays" role="group" aria-label="Days">
        {days.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={picked.includes(i)}
            onClick={() => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
          >
            {label}
          </button>
        ))}
      </div>
      <button type="submit" className="btn" disabled={!ready}>
        {brush ? `Paint ${brush.name}` : 'Erase'}
      </button>
      {ready && end <= start && <p className="hint">The part after midnight goes on the next day.</p>}
    </form>
  );
}

export function ModesPage({ date }: { date: DateKey | null }) {
  const state = useAppState();
  const today = useToday();
  const { modes, settings } = state;
  const [brushId, setBrushId] = useState<string | null>(() => modes[0]?.id ?? null);
  const [name, setName] = useState('');
  const brush = modes.find((m) => m.id === brushId) ?? null;
  const order = Array.from({ length: 7 }, (_, i) => (i + settings.weekStart) % 7);
  const weekday = parseKey(today).getDay();

  const week = startOfWeek(date ?? today, settings.weekStart);
  const dates = date ? order.map((_, i) => addDays(week, i)) : null;

  const columns: GridColumn[] = dates
    ? dates.map((d) => {
        const changed = state.modeDays.some((x) => x.id === d);
        return {
          key: d,
          label: (
            <>
              <span>{WEEKDAYS[parseKey(d).getDay()]}</span>
              <strong className="mg-mark">{parseKey(d).getDate()}</strong>
            </>
          ),
          spans: spansOn(state, d),
          today: d === today,
          changed,
          extra: changed && (
            <span className="mg-changed">
              Changed{' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => resetDates([d])}
                aria-label={`Go back to the usual week on ${formatDate(d)}`}
              >
                Reset
              </button>
            </span>
          ),
        };
      })
    : order.map((w) => ({
        key: String(w),
        label: <span className="mg-mark">{WEEKDAYS[w]}</span>,
        spans: state.modeWeek[w].spans,
        today: w === weekday,
      }));
  const dayLabels = dates
    ? dates.map((d) => `${WEEKDAYS[parseKey(d).getDay()]} ${parseKey(d).getDate()}`)
    : order.map((w) => WEEKDAYS[w]);

  function paintCols(cols: number[], start: number, end: number, nextDay = false) {
    const shift = nextDay ? 1 : 0;
    const modeId = brush?.id ?? null;
    if (dates)
      paintDates(
        cols.map((i) => addDays(dates[i], shift)),
        start,
        end,
        modeId,
      );
    else
      paintWeek(
        cols.map((i) => (order[i] + shift) % 7),
        start,
        end,
        modeId,
      );
  }

  function create() {
    const n = name.trim();
    setName('');
    if (!n) return;
    const existing = modes.find((m) => m.name.toLowerCase() === n.toLowerCase());
    setBrushId(existing ? existing.id : addMode(n));
  }

  function addStarters() {
    const ids = STARTERS.map(([n, color]) => addMode(n, color));
    setBrushId(ids[0]);
  }

  return (
    <div className="page modes-page">
      <header className="page-head">
        <h1>Time modes</h1>
        <p className="page-sub">
          Paint your week with the modes you spend it in. Tasks can then be fitted into time that suits them.
        </p>
      </header>

      {modes.length === 0 && (
        <div className="mode-starters">
          <p>
            You don't have any modes yet. Type your own below, or start with sleeping, on the train, free and busy at a
            desk.
          </p>
          <button type="button" className="btn" onClick={addStarters}>
            Add these four
          </button>
        </div>
      )}

      <div className="mode-brushes" role="radiogroup" aria-label="Paint with">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={brushId === m.id}
            className="mode-brush"
            style={modeStyle(m.color)}
            onClick={() => setBrushId(m.id)}
          >
            <span className="mode-swatch" aria-hidden />
            {m.name}
          </button>
        ))}
        {modes.length > 0 && (
          <button
            type="button"
            role="radio"
            aria-checked={brush === null}
            className="mode-brush"
            onClick={() => setBrushId(null)}
          >
            <Eraser size={14} aria-hidden />
            Eraser
          </button>
        )}
        <input
          className="picker-new"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') create();
          }}
          onBlur={create}
          placeholder={modes.length ? 'New mode' : 'Add a mode, e.g. sleeping'}
          aria-label="New mode"
        />
      </div>

      {brush && (
        <ModeSettings
          key={brush.id}
          mode={brush}
          week={state.modeWeek}
          onDelete={() => setBrushId(modes.find((m) => m.id !== brush.id)?.id ?? null)}
        />
      )}

      <div className="mode-view">
        <nav className="view-switch" aria-label="What to paint">
          <a href="#/modes" aria-current={date ? undefined : 'page'}>
            Usual week
          </a>
          <a href={`#/modes/${week}`} aria-current={date ? 'page' : undefined}>
            Specific dates
          </a>
        </nav>
        {dates && (
          <nav className="day-nav" aria-label="Change week">
            <a className="icon-btn" href={`#/modes/${addDays(week, -7)}`} aria-label="Previous week">
              <ChevronLeft size={18} />
            </a>
            <span className="mode-range">
              {formatShort(dates[0])} – {formatShort(dates[6])}
            </span>
            <a className="icon-btn" href={`#/modes/${addDays(week, 7)}`} aria-label="Next week">
              <ChevronRight size={18} />
            </a>
          </nav>
        )}
        <p className="muted">
          {dates
            ? 'Changes here only apply to these dates. Every other week stays as usual.'
            : 'This repeats every week.'}
        </p>
      </div>

      <ModeGrid columns={columns} modes={modes} brush={brush} disabled={modes.length === 0} onPaint={paintCols} />
      {modes.length > 0 && <ModeForm key={dates ? week : 'usual'} brush={brush} days={dayLabels} onPaint={paintCols} />}
    </div>
  );
}
