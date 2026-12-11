import { useState } from 'react';
import type { Repeat, Routine } from '../types';
import { useAppState } from '../store';
import { closeRoutine } from '../ui';
import { addRoutine, deleteRoutine, updateRoutine } from '../actions';
import {
  formatClock,
  formatDate,
  formatDuration,
  formatWeekday,
  parseClock,
  parseDuration,
  todayKey,
} from '../lib/dates';
import { WEEKDAYS, describeRepeat, nextOccurrence } from '../lib/routines';
import { describePlan } from '../lib/timers';
import { endIsByHand, withEnd, withEstimate, withStart } from '../lib/reserve';
import { Modal } from './Modal';
import { TagPicker } from './TagPicker';
import { TypePicker } from './TypePicker';
import { ModePicker } from './ModePicker';
import { AsPlannedField } from './AsPlannedField';

interface Draft {
  title: string;
  notes: string;
  tagIds: string[];
  typeId: string | null;
  modeIds: string[];
  type: Repeat['type'];
  interval: string;
  days: number[];
  monthDay: string;
  startDate: string;
  start: string;
  end: string;
  estimate: string;
  endByHand: boolean;
  asPlanned: boolean;
  active: boolean;
}

function toDraft(r?: Routine): Draft {
  const rep = r?.repeat;
  return {
    title: r?.title ?? '',
    notes: r?.notes ?? '',
    tagIds: r?.tagIds ?? [],
    typeId: r?.typeId ?? null,
    modeIds: r?.modeIds ?? [],
    type: rep?.type ?? 'daily',
    interval: String(rep && rep.type !== 'monthly' ? rep.interval : 1),
    days: rep?.type === 'weekly' ? rep.days : [1, 2, 3, 4, 5],
    monthDay: String(rep?.type === 'monthly' ? rep.day : new Date().getDate()),
    startDate: r?.startDate ?? todayKey(),
    start: r?.start != null ? formatClock(r.start) : '',
    end: r?.end != null ? formatClock(r.end) : '',
    estimate: r?.estimate ? formatDuration(r.estimate) : '',
    endByHand: endIsByHand(r?.start ?? null, r?.end ?? null, r?.estimate ?? null),
    asPlanned: r?.asPlanned ?? false,
    active: r?.active ?? true,
  };
}

export function RoutineEditor({ id }: { id: string }) {
  const state = useAppState();
  const { weekStart } = state.settings;
  const weekOrder = [0, 1, 2, 3, 4, 5, 6].map((i) => (i + weekStart) % 7);
  const existing = state.routines.find((r) => r.id === id);
  const [draft, setDraft] = useState(() => toDraft(existing));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const interval = Math.max(1, Math.round(Number(draft.interval) || 1));
  const repeat: Repeat =
    draft.type === 'daily'
      ? { type: 'daily', interval }
      : draft.type === 'weekly'
        ? { type: 'weekly', interval, days: [...draft.days].sort() }
        : { type: 'monthly', day: Math.min(31, Math.max(1, Math.round(Number(draft.monthDay) || 1))) };
  const estimate = parseDuration(draft.estimate);
  const estimateInvalid = draft.estimate.trim() !== '' && estimate === null;
  const start = parseClock(draft.start);
  let end = parseClock(draft.end);
  if (start !== null && end === null) end = Math.min(start + (estimate || 30), 24 * 60);
  const timeInvalid = start !== null && end !== null && end <= start;
  const noDays = draft.type === 'weekly' && draft.days.length === 0;
  const invalid = !draft.title.trim() || estimateInvalid || timeInvalid || noDays || !draft.startDate;

  const preview = invalid
    ? null
    : nextOccurrence(
        {
          ...(existing ?? { id: '', createdAt: 0, skips: [], notes: '', tagIds: [], active: true }),
          title: draft.title,
          repeat,
          startDate: draft.startDate,
          start,
          end,
          estimate,
        } as Routine,
        todayKey(),
      );

  function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (invalid) return;
    const fields = {
      title: draft.title.trim(),
      notes: draft.notes,
      tagIds: draft.tagIds,
      typeId: draft.typeId,
      modeIds: draft.modeIds,
      repeat,
      startDate: draft.startDate,
      start,
      end: start !== null ? end : null,
      estimate: estimate || null,
      asPlanned: draft.asPlanned,
      active: draft.active,
    };
    if (existing) updateRoutine(existing.id, fields);
    else addRoutine(fields);
    closeRoutine();
  }

  function remove() {
    if (!existing) return;
    if (!confirmDelete) return setConfirmDelete(true);
    deleteRoutine(existing.id);
    closeRoutine();
  }

  function toggleDay(day: number) {
    change('days', draft.days.includes(day) ? draft.days.filter((d) => d !== day) : [...draft.days, day]);
  }

  return (
    <Modal label={existing ? 'Edit routine' : 'New routine'} onClose={closeRoutine}>
      <form className="editor" onSubmit={save}>
        <input
          className="editor-title"
          value={draft.title}
          onChange={(e) => change('title', e.target.value)}
          placeholder="Routine name, e.g. Morning run"
          aria-label="Routine name"
          autoFocus
        />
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
          <ModePicker value={draft.modeIds} onChange={(ids) => change('modeIds', ids)} onLeave={closeRoutine} />
        </fieldset>

        <fieldset className="repeat">
          <legend>Repeats</legend>
          <div className="segmented" role="radiogroup" aria-label="Repeat">
            {(['daily', 'weekly', 'monthly'] as const).map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={draft.type === type}
                onClick={() => change('type', type)}
              >
                {type === 'daily' ? 'Daily' : type === 'weekly' ? 'Weekly' : 'Monthly'}
              </button>
            ))}
          </div>
          {draft.type !== 'monthly' && (
            <label className="inline-field">
              Every
              <input
                type="number"
                min={1}
                max={99}
                value={draft.interval}
                onChange={(e) => change('interval', e.target.value)}
                aria-label="Interval"
              />
              {draft.type === 'daily' ? (interval === 1 ? 'day' : 'days') : interval === 1 ? 'week' : 'weeks'}
            </label>
          )}
          {draft.type === 'weekly' && (
            <div className="weekdays" role="group" aria-label="Days of the week">
              {weekOrder.map((d) => (
                <button key={d} type="button" aria-pressed={draft.days.includes(d)} onClick={() => toggleDay(d)}>
                  {WEEKDAYS[d]}
                </button>
              ))}
            </div>
          )}
          {draft.type === 'monthly' && (
            <label className="inline-field">
              On day
              <input
                type="number"
                min={1}
                max={31}
                value={draft.monthDay}
                onChange={(e) => change('monthDay', e.target.value)}
                aria-label="Day of the month"
              />
              of each month
            </label>
          )}
          <p className="hint">
            {noDays
              ? 'Pick at least one day.'
              : `${describeRepeat(repeat, weekStart)}${preview ? `, next on ${formatWeekday(preview)}, ${formatDate(preview)}` : ''}`}
          </p>
        </fieldset>

        <div className="field-row">
          <label className="field">
            <span>Starts on</span>
            <input type="date" value={draft.startDate} onChange={(e) => change('startDate', e.target.value)} />
          </label>
          <label className="field">
            <span>Estimate</span>
            <input
              value={draft.estimate}
              onChange={(e) => setDraft((d) => withEstimate(d, e.target.value))}
              placeholder="e.g. 30m"
              aria-invalid={estimateInvalid}
            />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Reserve from</span>
            <input
              type="time"
              step={300}
              value={draft.start}
              onChange={(e) => setDraft((d) => withStart(d, e.target.value))}
            />
          </label>
          <label className="field">
            <span>Until</span>
            <input
              type="time"
              step={300}
              value={draft.end}
              onChange={(e) => setDraft((d) => withEnd(d, e.target.value))}
              aria-invalid={timeInvalid}
            />
          </label>
        </div>
        {timeInvalid && <p className="hint is-error">The end time has to be after the start.</p>}
        <AsPlannedField
          checked={draft.asPlanned}
          plan={timeInvalid ? null : describePlan({ start, end, estimate })}
          onChange={(on) => change('asPlanned', on)}
        />
        <textarea
          className="editor-notes"
          value={draft.notes}
          onChange={(e) => change('notes', e.target.value)}
          placeholder="Notes"
          aria-label="Notes"
          rows={2}
        />
        {existing && (
          <label className="check-field">
            <input
              type="checkbox"
              className="switch"
              checked={draft.active}
              onChange={(e) => change('active', e.target.checked)}
            />
            Active
          </label>
        )}
        <footer className="editor-actions">
          {existing && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              {confirmDelete ? 'Click again to delete' : 'Delete'}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={closeRoutine}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={invalid}>
            {existing ? 'Save' : 'Add routine'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
