import { useState } from 'react';
import type { Task } from '../types';
import { useAppState } from '../store';
import { closeEditor, type EditTarget } from '../ui';
import { addTask, deleteTask, updateTask } from '../actions';
import { formatDuration, parseDuration } from '../lib/dates';
import { Modal } from './Modal';
import { TagPicker } from './TagPicker';

interface Draft {
  title: string;
  notes: string;
  tagIds: string[];
  date: string;
  estimate: string;
}

function toDraft(t: Partial<Task>): Draft {
  return {
    title: t.title ?? '',
    notes: t.notes ?? '',
    tagIds: t.tagIds ?? [],
    date: t.date ?? '',
    estimate: t.estimate ? formatDuration(t.estimate) : '',
  };
}

export function TaskEditor({ target }: { target: EditTarget }) {
  const state = useAppState();
  const existing = 'id' in target ? state.tasks.find((t) => t.id === target.id) : undefined;
  const [draft, setDraft] = useState(() => toDraft(existing ?? ('defaults' in target ? target.defaults : {})));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const estimate = parseDuration(draft.estimate);
  const estimateInvalid = draft.estimate.trim() !== '' && estimate === null;

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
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
