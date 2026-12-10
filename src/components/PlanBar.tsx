import { useState } from 'react';
import type { DateKey } from '../types';
import { useAppState } from '../store';
import { placeTasks, type Place } from '../actions';
import { findTask } from '../lib/routines';
import { planDay } from '../lib/plan';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

interface Result {
  undo: Place[];
  left: string[];
  unmoded: number;
}

export function PlanBar({ date, today }: { date: DateKey; today: DateKey }) {
  const state = useAppState();
  const [result, setResult] = useState<Result | null>(null);

  function fit() {
    const now = new Date();
    const { placed, left, unmoded } = planDay(state, date, today, now.getHours() * 60 + now.getMinutes());
    const undo = placed.map((p) => {
      const t = findTask(state, p.id);
      return { id: p.id, date: t?.date ?? null, start: t?.start ?? null, end: t?.end ?? null };
    });
    placeTasks(placed);
    setResult({ undo, left: left.map((t) => t.title), unmoded });
  }

  function undo() {
    if (result) placeTasks(result.undo);
    setResult(null);
  }

  const moved = result?.undo.length ?? 0;

  return (
    <div className="plan-bar">
      <div className="plan-actions">
        <button className="btn" onClick={fit}>
          Fit into free time
        </button>
        <a className="link-btn" href={`#/modes/${date}`}>
          Change modes
        </a>
      </div>
      {result && (
        <div className="notice plan-notice" role="status">
          {moved > 0 && (
            <p>
              Fitted {moved} {moved === 1 ? 'task' : 'tasks'} into free time.{' '}
              <button className="link-btn" onClick={undo}>
                Undo
              </button>
            </p>
          )}
          {result.left.length > 0 && <p>No free time left that suits {list.format(result.left)}.</p>}
          {result.unmoded > 0 && (
            <p>
              {result.unmoded === 1
                ? '1 task has no modes, so it stayed where it was.'
                : `${result.unmoded} tasks have no modes, so they stayed where they were.`}
            </p>
          )}
          {moved === 0 && result.left.length === 0 && result.unmoded === 0 && (
            <p>Nothing to fit. Every task here already has a time.</p>
          )}
        </div>
      )}
    </div>
  );
}
