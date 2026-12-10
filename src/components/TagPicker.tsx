import { useState } from 'react';
import { useAppState } from '../store';
import { addTag } from '../actions';
import { tagStyle } from '../lib/colors';

interface Props {
  value: string[];
  onChange: (ids: string[]) => void;
}

export function TagPicker({ value, onChange }: Props) {
  const { tags } = useAppState();
  const [name, setName] = useState('');

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  }

  function create() {
    const n = name.trim().replace(/^#/, '');
    if (!n) return;
    const existing = tags.find((t) => t.name.toLowerCase() === n.toLowerCase());
    const id = existing ? existing.id : addTag(n);
    if (!value.includes(id)) onChange([...value, id]);
    setName('');
  }

  return (
    <div className="tag-picker">
      {tags.map((tag) => (
        <button
          key={tag.id}
          type="button"
          className="tag-toggle"
          style={tagStyle(tag.color)}
          aria-pressed={value.includes(tag.id)}
          onClick={() => toggle(tag.id)}
        >
          {tag.name}
        </button>
      ))}
      <input
        className="tag-new"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            create();
          }
        }}
        onBlur={create}
        placeholder={tags.length ? 'New tag' : 'Add a tag, e.g. writing'}
        aria-label="New tag"
      />
    </div>
  );
}
