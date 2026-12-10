import { Trash2 } from 'lucide-react';
import type { Task } from '../types';
import { deleteTask, toggleDone } from '../actions';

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
      <span className="task-title">
        <span className="title-text">{task.title}</span>
      </span>
      <button className="icon-btn" onClick={() => deleteTask(task.id)} aria-label="Delete task">
        <Trash2 size={16} />
      </button>
    </li>
  );
}
