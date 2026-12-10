import type { Task } from '../types';
import { toggleDone } from '../actions';
import { openTask } from '../ui';
import { formatDuration } from '../lib/dates';

export function TaskRow({ task }: { task: Task }) {
  return (
    <li className={'task' + (task.done ? ' is-done' : '')}>
      <label className="check">
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => toggleDone(task.id)}
          aria-label={task.done ? 'Mark as not done' : 'Mark as done'}
        />
      </label>
      <button className="task-title" onClick={() => openTask(task.id)}>
        <span className="title-text">{task.title}</span>
        {task.notes && <span className="task-notes">{task.notes}</span>}
      </button>
      <span className="task-meta">{task.estimate ? `~${formatDuration(task.estimate)}` : ''}</span>
    </li>
  );
}
