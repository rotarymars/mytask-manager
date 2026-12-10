import { useState } from 'react';
import { useAppState } from '../store';
import { ensureType } from '../actions';

interface Props {
  value: string | null;
  onChange: (id: string | null) => void;
}

export function TypePicker({ value, onChange }: Props) {
  const { types } = useAppState();
  const [name, setName] = useState('');
  const sorted = [...types].sort((a, b) => a.name.localeCompare(b.name));

  function create() {
    const n = name.trim();
    if (!n) return;
    onChange(ensureType(n));
    setName('');
  }

  return (
    <div className="type-picker">
      {sorted.map((type) => (
        <button
          key={type.id}
          type="button"
          className="type-toggle"
          aria-pressed={value === type.id}
          onClick={() => onChange(value === type.id ? null : type.id)}
        >
          {type.name}
        </button>
      ))}
      <input
        className="picker-new"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            create();
          }
        }}
        onBlur={create}
        placeholder={types.length ? 'New type' : 'Add a type, e.g. problem set'}
        aria-label="New type"
      />
    </div>
  );
}
