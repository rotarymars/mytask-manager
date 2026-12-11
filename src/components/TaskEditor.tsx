import { Fragment, useMemo, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import type { Session, Task } from '../types';
import { useAppState } from '../store';
import { askDuration, closeEditor, openRoutine, openTask, type EditTarget } from '../ui';
import { findTask } from '../lib/routines';
import {
  addComment,
  addSubtask,
  addTask,
  deleteTask,
  ensureTags,
  ensureType,
  toggleDone,
  updateTask,
} from '../actions';
import {
  formatClock,
  formatClockTime,
  formatDayAt,
  formatDuration,
  formatElapsed,
  formatTracked,
  parseClock,
  parseDuration,
  todayKey,
} from '../lib/dates';
import { useNow } from '../hooks/useNow';
import { trackedMs, typicalMinutes } from '../lib/stats';
import { describePlan } from '../lib/timers';
import { endIsByHand, withEnd, withEstimate, withStart } from '../lib/reserve';
import { ancestors, descendants } from '../lib/subtasks';
import { parseQuickAdd } from '../lib/quickAdd';
import { typeName } from '../lib/taskTypes';
import { Modal } from './Modal';
import { TagPicker } from './TagPicker';
import { TypePicker } from './TypePicker';
import { ModePicker } from './ModePicker';
import { FreeSlots } from './FreeSlots';
import { TaskComments } from './TaskComments';
import { TaskSubtasks } from './TaskSubtasks';
import { ParentPicker } from './ParentPicker';
import { AsPlannedField } from './AsPlannedField';

interface Draft {
  title: string;
  done: boolean;
  parentId: string | null;
  notes: string;
  tagIds: string[];
  typeId: string | null;
  modeIds: string[];
  date: string;
  deadline: string;
  start: string;
  end: string;
  estimate: string;
  endByHand: boolean;
  asPlanned: boolean;
  sessions: Session[];
}

function toDraft(t: Partial<Task>): Draft {
  return {
    title: t.title ?? '',
    done: t.done ?? false,
    parentId: t.parentId ?? null,
    notes: t.notes ?? '',
    tagIds: t.tagIds ?? [],
    typeId: t.typeId ?? null,
    modeIds: t.modeIds ?? [],
    date: t.date ?? '',
    deadline: t.deadline ?? '',
    start: t.start != null ? formatClock(t.start) : '',
    end: t.end != null ? formatClock(t.end) : '',
    estimate: t.estimate ? formatDuration(t.estimate) : '',
    endByHand: endIsByHand(t.start ?? null, t.end ?? null, t.estimate ?? null),
    asPlanned: t.asPlanned ?? false,
    sessions: t.sessions ?? [],
  };
}

export function TaskEditor({ target }: { target: EditTarget }) {
  const state = useAppState();
  const existing = 'id' in target ? findTask(state, target.id) : undefined;
  const routine = existing?.routineId ? state.routines.find((r) => r.id === existing.routineId) : undefined;
  const [draft, setDraft] = useState(() => toDraft(existing ?? ('defaults' in target ? target.defaults : {})));
  const [lookFrom, setLookFrom] = useState(draft.date);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [extra, setExtra] = useState('');
  const [comment, setComment] = useState('');
  const [subtask, setSubtask] = useState('');
  const timer = existing ? state.timers.find((t) => t.taskId === existing.id) : undefined;
  const running = !!timer;
  const now = useNow(1000, running);

  const estimate = parseDuration(draft.estimate);
  const estimateInvalid = draft.estimate.trim() !== '' && estimate === null;
  const start = draft.date ? parseClock(draft.start) : null;
  let end = draft.date ? parseClock(draft.end) : null;
  if (start !== null && end === null) end = Math.min(start + (estimate || 30), 24 * 60);
  const timeInvalid = start !== null && end !== null && end <= start;
  const plan = timeInvalid ? null : describePlan({ start, end: start !== null ? end : null, estimate });

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  const typical = useMemo(
    () =>
      typicalMinutes(state.tasks, {
        id: existing?.id ?? '',
        typeId: draft.typeId,
        routineId: existing?.routineId ?? null,
      }),
    [state.tasks, existing?.id, existing?.routineId, draft.typeId],
  );
  const typicalLabel =
    typical &&
    (typical.source === 'routine'
      ? 'This routine usually takes'
      : `${state.types.find((t) => t.id === draft.typeId)?.name ?? 'This type'} tasks usually take`);

  const length =
    start !== null && end !== null && end > start
      ? end - start
      : estimate || (typical ? Math.max(15, Math.round(typical.avg / 15) * 15) : 30);

  const extraMinutes = parseDuration(extra);
  const trackedTotal = draft.sessions.reduce((sum, x) => sum + x.end - x.start, 0);
  const parentTask = draft.parentId ? state.tasks.find((t) => t.id === draft.parentId) : undefined;
  const path = parentTask ? [...ancestors(state.tasks, parentTask.id), parentTask] : [];
  const below = existing ? descendants(state.tasks, existing.id) : [];
  const trackedBelow = below.reduce((sum, t) => sum + trackedMs(t), 0);

  function addTime() {
    if (!extraMinutes) return;
    const end = existing?.doneAt ?? Date.now();
    change('sessions', [...draft.sessions, { start: end - extraMinutes * 60_000, end, at: Date.now() }]);
    setExtra('');
  }

  function postComment() {
    const text = comment.trim();
    if (!text || !existing) return;
    addComment(existing.id, text);
    setComment('');
  }

  function postSubtask() {
    const text = subtask.trim();
    if (!text || !existing) return;
    const parsed = parseQuickAdd(text, todayKey(), state.modes);
    addSubtask(existing.id, {
      title: parsed.title,
      ...(parsed.tags.length > 0 && { tagIds: [...new Set([...existing.tagIds, ...ensureTags(parsed.tags)])] }),
      ...(parsed.type && { typeId: ensureType(typeName(parsed.type)) }),
      ...(parsed.modeIds.length > 0 && { modeIds: parsed.modeIds }),
      ...(parsed.deadline && { deadline: parsed.deadline }),
      ...(parsed.estimate && { estimate: parsed.estimate }),
      ...(parsed.start !== null && { date: existing.date ?? todayKey(), start: parsed.start, end: parsed.end }),
    });
    setSubtask('');
  }

  function persist(): string | null {
    const title = draft.title.trim();
    if (!title || estimateInvalid || timeInvalid) return null;
    const fields = {
      title,
      parentId: parentTask ? parentTask.id : null,
      notes: draft.notes,
      tagIds: draft.tagIds,
      typeId: draft.typeId,
      modeIds: draft.modeIds,
      date: draft.date || null,
      deadline: draft.deadline || null,
      start: start !== null ? start : null,
      end: start !== null ? end : null,
      estimate: estimate || null,
      asPlanned: draft.asPlanned,
      sessions: draft.sessions,
    };
    if (!existing) {
      const id = addTask(fields);
      if (draft.done) toggleDone(id);
      return id;
    }
    updateTask(existing.id, fields);
    postComment();
    postSubtask();
    if (draft.done !== existing.done) toggleDone(existing.id);
    return existing.id;
  }

  function save(e?: React.FormEvent) {
    e?.preventDefault();
    const id = persist();
    if (id === null) return;
    closeEditor();
    const finished = draft.done && !existing?.done;
    const untracked = trackedTotal === 0 && !timer && !(draft.asPlanned && plan);
    if (finished && untracked && state.settings.askDuration) askDuration(id);
  }

  function goTo(id: string) {
    if (persist() !== null) openTask(id);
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
        {path.length > 0 && (
          <nav className="editor-path" aria-label="Part of">
            {path.map((p) => (
              <Fragment key={p.id}>
                <button type="button" className="link-btn" onClick={() => goTo(p.id)}>
                  {p.title}
                </button>
                <ChevronRight size={13} aria-hidden />
              </Fragment>
            ))}
          </nav>
        )}
        <input
          className="editor-title"
          value={draft.title}
          onChange={(e) => change('title', e.target.value)}
          placeholder="Task name"
          aria-label="Task name"
          autoFocus
        />
        <div className="editor-status">
          <div className="segmented" role="radiogroup" aria-label="Status">
            {[false, true].map((done) => (
              <button
                key={String(done)}
                type="button"
                role="radio"
                aria-checked={draft.done === done}
                onClick={() => change('done', done)}
              >
                {done ? 'Done' : 'To do'}
              </button>
            ))}
          </div>
          {draft.done && existing?.done && existing.doneAt !== null && (
            <span className="muted">Finished {formatDayAt(existing.doneAt)}</span>
          )}
        </div>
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
        {routine && (
          <p className="hint routine-link">
            From the routine{' '}
            <button type="button" className="link-btn" onClick={() => openRoutine(routine.id)}>
              {routine.title}
            </button>
            . Changes here only affect this day.
          </p>
        )}
        {existing && (
          <TaskSubtasks task={existing} text={subtask} onText={setSubtask} onAdd={postSubtask} onOpen={goTo} />
        )}
        <fieldset className="picker-field">
          <legend>Tags</legend>
          <TagPicker value={draft.tagIds} onChange={(ids) => change('tagIds', ids)} />
        </fieldset>
        <fieldset className="picker-field">
          <legend>Type</legend>
          <TypePicker value={draft.typeId} onChange={(id) => change('typeId', id)} />
        </fieldset>
        <fieldset className="picker-field">
          <legend>Can be done while</legend>
          <ModePicker value={draft.modeIds} onChange={(ids) => change('modeIds', ids)} onLeave={closeEditor} />
        </fieldset>
        <fieldset className="picker-field">
          <legend>Part of</legend>
          <ParentPicker
            taskId={existing?.id ?? null}
            value={draft.parentId}
            onChange={(id) => change('parentId', id)}
          />
        </fieldset>
        <div className="field-row">
          <label className="field">
            <span>Day</span>
            <input
              type="date"
              value={draft.date}
              onChange={(e) => {
                change('date', e.target.value);
                setLookFrom(e.target.value);
              }}
            />
          </label>
          <label className="field">
            <span>Deadline</span>
            <input type="date" value={draft.deadline} onChange={(e) => change('deadline', e.target.value)} />
          </label>
          <label className="field">
            <span>Estimate</span>
            <input
              value={draft.estimate}
              onChange={(e) => setDraft((d) => withEstimate(d, e.target.value))}
              placeholder="e.g. 45m"
              aria-invalid={estimateInvalid}
            />
          </label>
        </div>
        {draft.date && draft.deadline && draft.deadline < draft.date && (
          <p className="hint is-error">The deadline is before the day it's planned for.</p>
        )}
        {typical && (
          <p className="hint">
            {typicalLabel} {formatDuration(typical.avg)}
            {typical.count > 1 ? ` (average of the last ${typical.count})` : ' (one finished task so far)'}.{' '}
            {Math.round(typical.avg) !== estimate && (
              <button
                type="button"
                className="link-btn"
                onClick={() => setDraft((d) => withEstimate(d, formatDuration(typical.avg)))}
              >
                Use as estimate
              </button>
            )}
          </p>
        )}
        <div className="field-row">
          <label className="field">
            <span>Reserve from</span>
            <input
              type="time"
              step={300}
              value={draft.start}
              onChange={(e) => setDraft((d) => withStart(d, e.target.value))}
              disabled={!draft.date}
            />
          </label>
          <label className="field">
            <span>Until</span>
            <input
              type="time"
              step={300}
              value={draft.end}
              onChange={(e) => setDraft((d) => withEnd(d, e.target.value))}
              disabled={!draft.date}
              aria-invalid={timeInvalid}
            />
          </label>
        </div>
        {draft.modeIds.length > 0 && (
          <FreeSlots
            task={{ id: existing?.id ?? '', modeIds: draft.modeIds }}
            length={length}
            from={lookFrom}
            date={draft.date}
            start={start}
            deadline={draft.deadline}
            onPick={(slot) =>
              setDraft((d) => ({
                ...d,
                date: slot.date,
                start: formatClock(slot.start),
                end: formatClock(slot.end),
                endByHand: false,
              }))
            }
          />
        )}
        {!draft.date && draft.modeIds.length === 0 && <p className="hint">Pick a day to reserve time for this task.</p>}
        {timeInvalid && <p className="hint is-error">The end time has to be after the start.</p>}
        <AsPlannedField checked={draft.asPlanned} plan={plan} onChange={(on) => change('asPlanned', on)} />
        <section className="time-spent">
          <h3>
            Time spent <span>{formatTracked(trackedTotal)}</span>
            {trackedBelow > 0 && <small>({formatTracked(trackedTotal + trackedBelow)} with sub-tasks)</small>}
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
                    onClick={() =>
                      change(
                        'sessions',
                        draft.sessions.filter((_, j) => j !== i),
                      )
                    }
                    aria-label="Remove this entry"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
              {timer && (
                <li className="is-running">
                  <span>Now</span>
                  <span>{formatClockTime(timer.start)}–</span>
                  <span className="session-len">{formatElapsed(now - timer.start)}</span>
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
        {existing && <TaskComments task={existing} text={comment} onText={setComment} onPost={postComment} />}
        <footer className="editor-actions">
          {existing && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              {!confirmDelete
                ? 'Delete'
                : below.length > 0
                  ? `Click again to delete with ${below.length} ${below.length === 1 ? 'sub-task' : 'sub-tasks'}`
                  : 'Click again to delete'}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={closeEditor}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!draft.title.trim() || estimateInvalid || timeInvalid}
          >
            {existing ? 'Save' : 'Add task'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
