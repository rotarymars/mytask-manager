import { useState } from 'react';
import { X } from 'lucide-react';
import { useAppState } from '../store';
import { closeAsk, useUI } from '../ui';
import { logSession, logTime } from '../actions';
import { formatDuration, parseDuration } from '../lib/dates';
import { trackedMs, typicalMinutes } from '../lib/stats';
import { describePlan, plannedSession } from '../lib/timers';

export function DurationPrompt() {
  const { asking } = useUI();
  const { tasks } = useAppState();
  const [text, setText] = useState('');
  const task = tasks.find((t) => t.id === asking);
  if (!task || !task.done || task.doneAt === null || trackedMs(task) > 0) return null;

  const reserved = task.start !== null && task.end !== null ? plannedSession(task, task.doneAt) : null;
  const reservedLabel = reserved ? describePlan(task) : null;
  const taken = reserved ? [(reserved.end - reserved.start) / 60_000] : [];
  const typical = typicalMinutes(tasks, task);
  const choices: number[] = [];
  for (const m of [task.estimate, typical && Math.max(5, Math.round(typical.avg / 5) * 5), 15, 30, 60]) {
    if (m && taken.length + choices.length < 4 && ![...taken, ...choices].some((c) => Math.abs(c - m) < 5)) {
      choices.push(m);
    }
  }
  choices.sort((a, b) => a - b);
  const typed = parseDuration(text);

  function done() {
    setText('');
    closeAsk();
  }

  function log(minutes: number) {
    logTime(task!.id, minutes, task!.doneAt!);
    done();
  }

  return (
    <div className="duration-prompt" role="dialog" aria-labelledby="duration-question">
      <p id="duration-question">
        How long did <strong>{task.title}</strong> take?
      </p>
      <div className="duration-choices">
        {reserved && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              logSession(task.id, reserved);
              done();
            }}
            title="As planned"
            aria-label={`As planned, ${reservedLabel}`}
          >
            {reservedLabel}
          </button>
        )}
        {choices.map((m) => (
          <button key={m} type="button" className="btn" onClick={() => log(m)}>
            {formatDuration(m)}
          </button>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typed) log(typed);
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && closeAsk()}
            placeholder="Other"
            aria-label="Other length, e.g. 25m"
            aria-invalid={text.trim() !== '' && !typed}
          />
        </form>
      </div>
      <button type="button" className="icon-btn duration-close" onClick={closeAsk} aria-label="Skip" title="Skip">
        <X size={16} />
      </button>
    </div>
  );
}
