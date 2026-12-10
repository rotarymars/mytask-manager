import { useAppState } from '../store';
import { modeStyle } from '../lib/colors';

interface Props {
  value: string[];
  onChange: (ids: string[]) => void;
  onLeave?: () => void;
}

export function ModePicker({ value, onChange, onLeave }: Props) {
  const { modes } = useAppState();

  if (modes.length === 0) {
    return (
      <p className="picker-hint">
        Add modes like sleeping or free on the{' '}
        <a href="#/modes" onClick={onLeave}>
          Modes page
        </a>{' '}
        first.
      </p>
    );
  }

  return (
    <div className="mode-picker">
      {modes.map((m) => (
        <button
          key={m.id}
          type="button"
          className="mode-toggle"
          style={modeStyle(m.color)}
          aria-pressed={value.includes(m.id)}
          onClick={() => onChange(value.includes(m.id) ? value.filter((id) => id !== m.id) : [...value, m.id])}
        >
          {m.name}
        </button>
      ))}
    </div>
  );
}
