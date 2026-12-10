import { useId, useState } from 'react';
import { X } from 'lucide-react';
import { useAppState } from '../store';
import { formatShort } from '../lib/dates';
import { descendants } from '../lib/subtasks';
import { fold } from '../lib/search';
import { Highlight } from './Highlight';

interface Props {
  taskId: string | null;
  value: string | null;
  onChange: (id: string | null) => void;
}

export function ParentPicker({ taskId, value, onChange }: Props) {
  const { tasks } = useAppState();
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const parent = value ? tasks.find((t) => t.id === value) : undefined;
  const words = fold(text).split(/\s+/).filter(Boolean);
  const banned = new Set(taskId ? [taskId, ...descendants(tasks, taskId).map((t) => t.id)] : []);
  const options =
    words.length === 0
      ? []
      : tasks
          .filter(
            (t) => !t.done && !banned.has(t.id) && t.id !== value && words.every((w) => fold(t.title).includes(w)),
          )
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, 6);
  const current = Math.min(active, options.length - 1);

  function pick(id: string) {
    onChange(id);
    setText('');
    setActive(0);
  }

  return (
    <div className="parent-picker">
      {parent && (
        <span className="parent-chip">
          {parent.title}
          <button
            type="button"
            className="icon-btn"
            onClick={() => onChange(null)}
            aria-label={`Take it out of ${parent.title}`}
            title="Make it a task of its own"
          >
            <X size={13} />
          </button>
        </span>
      )}
      <div className="parent-search">
        <input
          className="picker-new"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const step = e.key === 'ArrowDown' ? 1 : -1;
              setActive((current + step + options.length) % Math.max(options.length, 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (options[current]) pick(options[current].id);
            } else if (e.key === 'Escape' && text) {
              e.preventDefault();
              setText('');
            }
          }}
          placeholder={parent ? 'Move it under another task' : 'Find a task to put it under'}
          aria-label={parent ? 'Move it under another task' : 'Find a task to put it under'}
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={options[current] ? `${listId}-${options[current].id}` : undefined}
        />
        {options.length > 0 && (
          <ul className="parent-options" id={listId} role="listbox">
            {options.map((t, i) => (
              <li
                key={t.id}
                id={`${listId}-${t.id}`}
                role="option"
                aria-selected={i === current}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(t.id)}
                onPointerEnter={() => setActive(i)}
              >
                <span>
                  <Highlight text={t.title} words={words} />
                </span>
                {t.date && <span className="muted">{formatShort(t.date)}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
