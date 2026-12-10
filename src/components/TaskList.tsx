import type { ReactNode } from 'react';
import type { Task } from '../types';
import { useUI } from '../ui';
import { TaskRow } from './TaskRow';

export interface Match {
  words: string[];
  snippet: string | null;
  inComment?: boolean;
}

interface Props {
  tasks: Task[];
  empty?: string;
  showDate?: boolean;
  flat?: boolean;
  matches?: Map<string, Match>;
}

export function TaskList({ tasks, empty, showDate, flat, matches }: Props) {
  const { folded } = useUI();
  if (tasks.length === 0) return empty ? <p className="empty">{empty}</p> : null;

  const ids = new Set(tasks.map((t) => t.id));
  const kids = new Map<string, Task[]>();
  const roots: Task[] = [];
  for (const t of tasks) {
    if (!flat && t.parentId && ids.has(t.parentId)) kids.set(t.parentId, [...(kids.get(t.parentId) ?? []), t]);
    else roots.push(t);
  }

  const item = (task: Task, depth: number, under?: Task): ReactNode => {
    const children = kids.get(task.id) ?? [];
    const open = !folded.includes(task.id);
    return (
      <li key={task.id}>
        <TaskRow
          task={task}
          depth={depth}
          under={under}
          showDate={showDate}
          match={matches?.get(task.id)}
          fold={children.length > 0 ? open : undefined}
        />
        {children.length > 0 && open && <ul className="subtasks">{children.map((c) => item(c, depth + 1, task))}</ul>}
      </li>
    );
  };

  return (
    <ul className={'task-list' + (tasks.some((t) => t.start !== null) ? ' has-times' : '')}>
      {roots.map((t) => item(t, 0))}
    </ul>
  );
}
