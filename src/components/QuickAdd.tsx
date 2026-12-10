import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type { DateKey } from '../types';
import { useAppState } from '../store';
import { addTask, ensureTags, ensureType } from '../actions';
import { parseQuickAdd } from '../lib/quickAdd';
import { formatClock, formatDue, formatDuration, todayKey } from '../lib/dates';
import { modeStyle, tagStyle } from '../lib/colors';
import { findType, typeName } from '../lib/taskTypes';

interface Props {
  date?: DateKey | null;
  placeholder?: string;
}

export function QuickAdd({ date = null, placeholder = 'Add a task' }: Props) {
  const { tags, types, modes } = useAppState();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const parsed = useMemo(() => parseQuickAdd(text, todayKey(), modes), [text, modes]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    addTask({
      title: parsed.title,
      date: parsed.start !== null ? (date ?? todayKey()) : date,
      tagIds: ensureTags(parsed.tags),
      typeId: parsed.type ? ensureType(typeName(parsed.type)) : null,
      modeIds: parsed.modeIds,
      deadline: parsed.deadline,
      estimate: parsed.estimate,
      start: parsed.start,
      end: parsed.end,
    });
    setText('');
  }

  const found =
    parsed.tags.length > 0 ||
    parsed.type !== null ||
    parsed.modeIds.length > 0 ||
    parsed.deadline !== null ||
    parsed.estimate !== null ||
    parsed.start !== null;
  const type = parsed.type ? findType(types, parsed.type) : undefined;

  return (
    <form className="quick-add" onSubmit={submit}>
      <Plus size={18} aria-hidden />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-describedby="quick-add-found"
      />
      {focused && !text && <span className="quick-tip">Try #tag, /type, @mode, !fri, 30m or 9:00-10:00</span>}
      <div id="quick-add-found" className="quick-found" aria-live="polite">
        {found && (
          <>
            {parsed.type &&
              (type ? (
                <span className="type-label">{type.name}</span>
              ) : (
                <span className="type-label chip-new" title="New type">
                  +{typeName(parsed.type)}
                </span>
              ))}
            {parsed.tags.map((name) => {
              const tag = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
              return tag ? (
                <span key={name} className="tag" style={tagStyle(tag.color)}>
                  {tag.name}
                </span>
              ) : (
                <span key={name} className="tag chip-new" title="New tag">
                  +{name}
                </span>
              );
            })}
            {modes
              .filter((m) => parsed.modeIds.includes(m.id))
              .map((m) => (
                <span key={m.id} className="mode-chip" style={modeStyle(m.color)}>
                  {m.name}
                </span>
              ))}
            {parsed.deadline && <span className="task-due">{formatDue(parsed.deadline, todayKey())}</span>}
            {parsed.estimate !== null && <span>~{formatDuration(parsed.estimate)}</span>}
            {parsed.start !== null && parsed.end !== null && (
              <span>
                {date ? '' : 'Today '}
                {formatClock(parsed.start)}–{formatClock(parsed.end)}
              </span>
            )}
          </>
        )}
      </div>
    </form>
  );
}
