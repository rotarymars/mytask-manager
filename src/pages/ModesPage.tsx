import { useState } from 'react';
import { Eraser } from 'lucide-react';
import type { ModeDay, TimeMode } from '../types';
import { useAppState } from '../store';
import { addMode, deleteMode, paintWeek, updateMode } from '../actions';
import { TAG_COLORS, modeStyle, tagStyle } from '../lib/colors';
import { formatDuration, parseKey } from '../lib/dates';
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

export function ModesPage() {
  const state = useAppState();
  const today = useToday();
  const { modes, settings } = state;
  const [brushId, setBrushId] = useState<string | null>(() => modes[0]?.id ?? null);
  const [name, setName] = useState('');
  const brush = modes.find((m) => m.id === brushId) ?? null;
  const order = Array.from({ length: 7 }, (_, i) => (i + settings.weekStart) % 7);
  const weekday = parseKey(today).getDay();

  const columns: GridColumn[] = order.map((w) => ({
    key: String(w),
    label: <span className="mg-weekday">{WEEKDAYS[w]}</span>,
    spans: state.modeWeek[w].spans,
    today: w === weekday,
  }));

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

      <ModeGrid
        columns={columns}
        modes={modes}
        brush={brush}
        disabled={modes.length === 0}
        onPaint={(cols, start, end) =>
          paintWeek(
            cols.map((i) => order[i]),
            start,
            end,
            brush?.id ?? null,
          )
        }
      />
    </div>
  );
}
