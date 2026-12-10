import { useEffect } from 'react';
import { Check, Square } from 'lucide-react';
import { useAppState } from '../store';
import { stopTimer, toggleDone } from '../actions';
import { openTask } from '../ui';
import { useNow } from '../hooks/useNow';
import { formatElapsed } from '../lib/dates';

export function TimerBar() {
  const { timer, tasks } = useAppState();
  const now = useNow(1000, !!timer);
  const task = timer ? tasks.find((t) => t.id === timer.taskId) : undefined;
  const elapsed = timer ? formatElapsed(now - timer.start) : '';

  useEffect(() => {
    document.title = task ? `${elapsed} ${task.title}` : 'mytask';
  }, [task, elapsed]);

  if (!timer || !task) return null;

  return (
    <div className="timer-bar" role="status">
      <span className="timer-dot" aria-hidden />
      <button className="timer-task" onClick={() => openTask(task.id)}>
        {task.title}
      </button>
      <span className="timer-elapsed">{elapsed}</span>
      <button className="btn" onClick={stopTimer}>
        <Square size={14} aria-hidden /> Stop
      </button>
      <button className="btn btn-primary" onClick={() => toggleDone(task.id)}>
        <Check size={14} aria-hidden /> Done
      </button>
    </div>
  );
}
