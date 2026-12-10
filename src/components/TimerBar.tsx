import { useEffect } from 'react';
import { Check, Square } from 'lucide-react';
import { useAppState } from '../store';
import { stopAllTimers, stopTimer, toggleDone } from '../actions';
import { openTask } from '../ui';
import { useNow } from '../hooks/useNow';
import { formatElapsed } from '../lib/dates';

export function TimerBar() {
  const { timers, tasks } = useAppState();
  const now = useNow(1000, timers.length > 0);
  const running = timers.flatMap((timer) => {
    const task = tasks.find((t) => t.id === timer.taskId);
    return task ? [{ task, elapsed: formatElapsed(now - timer.start) }] : [];
  });
  const latest = running.at(-1);
  const title = latest
    ? `${latest.elapsed} ${latest.task.title}${running.length > 1 ? ` +${running.length - 1}` : ''}`
    : 'mytask';

  useEffect(() => {
    document.title = title;
  }, [title]);

  if (running.length === 0) return null;

  return (
    <section className="timer-bar" aria-label="Running timers">
      <ul className="timer-list">
        {running.map(({ task, elapsed }) => (
          <li key={task.id} className="timer-row">
            <span className="timer-dot" aria-hidden />
            <button className="timer-task" onClick={() => openTask(task.id)}>
              {task.title}
            </button>
            <span className="timer-elapsed">{elapsed}</span>
            <button className="btn" onClick={() => stopTimer(task.id)} aria-label={`Stop timer for ${task.title}`}>
              <Square size={14} aria-hidden />
              <span className="btn-text">Stop</span>
            </button>
            <button
              className="btn btn-primary"
              onClick={() => toggleDone(task.id)}
              aria-label={`Done with ${task.title}`}
            >
              <Check size={14} aria-hidden />
              <span className="btn-text">Done</span>
            </button>
          </li>
        ))}
      </ul>
      {running.length > 1 && (
        <div className="timer-foot">
          <span>{running.length} timers running</span>
          <button className="link-btn" onClick={stopAllTimers}>
            Stop all
          </button>
        </div>
      )}
    </section>
  );
}
