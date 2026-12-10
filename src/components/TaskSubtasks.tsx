import type { Task } from '../types';
import { useAppState } from '../store';
import { toggleDone } from '../actions';
import { formatShort } from '../lib/dates';
import { progress } from '../lib/subtasks';

interface Props {
  task: Task;
  text: string;
  onText: (text: string) => void;
  onAdd: () => void;
  onOpen: (id: string) => void;
}

export function TaskSubtasks({ task, text, onText, onAdd, onOpen }: Props) {
  const { tasks } = useAppState();
  const kids = tasks.filter((t) => t.parentId === task.id).sort((a, b) => a.createdAt - b.createdAt);
  const done = kids.filter((t) => t.done).length;

  return (
    <section className="subtask-box">
      <h3>
        Sub-tasks
        {kids.length > 0 && (
          <span>
            {done} of {kids.length} done
          </span>
        )}
      </h3>
      {kids.length > 0 && (
        <ul className="subtask-list">
          {kids.map((k) => {
            const sub = progress(tasks, k.id);
            return (
              <li key={k.id} className={k.done ? 'is-done' : undefined}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={k.done}
                    onChange={() => toggleDone(k.id)}
                    aria-label={`${k.title}, ${k.done ? 'mark as not done' : 'mark as done'}`}
                  />
                </label>
                <button type="button" className="subtask-title" onClick={() => onOpen(k.id)}>
                  {k.title}
                </button>
                <span className="subtask-meta">
                  {k.date && k.date !== task.date && formatShort(k.date)}
                  {sub.total > 0 && (
                    <span title="Sub-tasks done">
                      {sub.done}/{sub.total}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <input
        className="subtask-new"
        value={text}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          onAdd();
        }}
        placeholder="Add a sub-task"
        aria-label="Add a sub-task"
      />
    </section>
  );
}
