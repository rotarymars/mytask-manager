import { useState } from 'react';
import { Eraser } from 'lucide-react';
import { useAppState } from '../store';
import { addMode, paintWeek } from '../actions';
import { modeStyle } from '../lib/colors';
import { parseKey } from '../lib/dates';
import { WEEKDAYS } from '../lib/routines';
import { useToday } from '../hooks/useToday';
import { ModeGrid, type GridColumn } from '../components/ModeGrid';

const STARTERS = [
  ['Sleeping', '#c7aeff'],
  ['On the train', '#82cfff'],
  ['Free', '#9be36d'],
  ['Busy at a desk', '#ffb65c'],
] as const;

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
