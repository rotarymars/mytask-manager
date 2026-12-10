import { useState } from 'react';
import { X } from 'lucide-react';
import type { Session, Task } from '../types';
import { useAppState } from '../store';
import { closeEditor, type EditTarget } from '../ui';
import { addTask, deleteTask, updateTask } from '../actions';
import { formatClockTime, formatDuration, formatElapsed, formatTracked, parseDuration } from '../lib/dates';
import { useNow } from '../hooks/useNow';
import { Modal } from './Modal';
import { TagPicker } from './TagPicker';

interface Draft {
  title: string;
  notes: string;
  tagIds: string[];
  date: string;
  estimate: string;
  sessions: Session[];
}

function toDraft(t: Partial<Task>): Draft {
  return {
    title: t.title ?? '',
    notes: t.notes ?? '',
    tagIds: t.tagIds ?? [],
    date: t.date ?? '',
    estimate: t.estimate ? formatDuration(t.estimate) : '',
    sessions: t.sessions ?? [],
  };
}

export function TaskEditor({ target }: { target: EditTarget }) {
  const state = useAppState();
  const existing = 'id' in target ? state.tasks.find((t) => t.id === target.id) : undefined;
  const [draft, setDraft] = useState(() => toDraft(existing ?? ('defaults' in target ? target.defaults : {})));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [extra, setExtra] = useState('');
  const running = !!existing && state.timer?.taskId === existing.id;
  const now = useNow(1000, running);

  const estimate = parseDuration(draft.estimate);
  const estimateInvalid = draft.estimate.trim() !== '' && estimate === null;

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  const extraMinutes = parseDuration(extra);
  const trackedTotal = draft.sessions.reduce((sum, x) => sum + x.end - x.start, 0);

  function addTime() {
    if (!extraMinutes) return;
    const end = existing?.doneAt ?? Date.now();
    change('sessions', [...draft.sessions, { start: end - extraMinutes * 60_000, end }]);
    setExtra('');
  }

  function save(e?: React.FormEvent) {
    e?.preventDefault();
    const title = draft.title.trim();
    if (!title || estimateInvalid) return;
    const fields = {
      title,
      notes: draft.notes,
      tagIds: draft.tagIds,
      date: draft.date || null,
      estimate: estimate || null,
      sessions: draft.sessions,
    };
    if (existing) updateTask(existing.id, fields);
    else addTask(fields);
    closeEditor();
  }

  function remove() {
    if (!existing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteTask(existing.id);
    closeEditor();
  }

  return (
    <Modal label={existing ? 'Edit task' : 'New task'} onClose={closeEditor}>
      <form className="editor" onSubmit={save}>
        <input
          className="editor-title"
          value={draft.title}
          onChange={(e) => change('title', e.target.value)}
          placeholder="Task name"
          aria-label="Task name"
          autoFocus
        />
        <textarea
          className="editor-notes"
          value={draft.notes}
          onChange={(e) => change('notes', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
          }}
          placeholder="Notes"
          aria-label="Notes"
          rows={3}
        />
        <TagPicker value={draft.tagIds} onChange={(ids) => change('tagIds', ids)} />
        <div className="field-row">
          <label className="field">
            <span>Day</span>
            <input type="date" value={draft.date} onChange={(e) => change('date', e.target.value)} />
          </label>
          <label className="field">
            <span>Estimate</span>
            <input
              value={draft.estimate}
              onChange={(e) => change('estimate', e.target.value)}
              placeholder="e.g. 45m"
              aria-invalid={estimateInvalid}
            />
          </label>
        </div>
        <section className="time-spent">
          <h3>
            Time spent <span>{formatTracked(trackedTotal)}</span>
          </h3>
          {(draft.sessions.length > 0 || running) && (
            <ul className="sessions">
              {draft.sessions.map((x, i) => (
                <li key={`${x.start}-${i}`}>
                  <span>{new Date(x.start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  <span>
                    {formatClockTime(x.start)}–{formatClockTime(x.end)}
                  </span>
                  <span className="session-len">{formatTracked(x.end - x.start)}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => change('sessions', draft.sessions.filter((_, j) => j !== i))}
                    aria-label="Remove this entry"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
              {running && state.timer && (
                <li className="is-running">
                  <span>Now</span>
                  <span>{formatClockTime(state.timer.start)}–</span>
                  <span className="session-len">{formatElapsed(now - state.timer.start)}</span>
                  <span />
                </li>
              )}
            </ul>
          )}
          <div className="add-time">
            <input
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTime();
                }
              }}
              placeholder="Log time, e.g. 25m"
              aria-label="Log time"
            />
            <button type="button" className="btn" onClick={addTime} disabled={!extraMinutes}>
              Log
            </button>
          </div>
        </section>
        <footer className="editor-actions">
          {existing && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              {confirmDelete ? 'Click again to delete' : 'Delete'}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={closeEditor}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!draft.title.trim() || estimateInvalid}>
            {existing ? 'Save' : 'Add task'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
