import type { Task } from '../types';
import { TaskRow } from './TaskRow';

interface Props {
  tasks: Task[];
  empty?: string;
  showDate?: boolean;
}

export function TaskList({ tasks, empty, showDate }: Props) {
  if (tasks.length === 0) return empty ? <p className="empty">{empty}</p> : null;
  return (
    <ul className={'task-list' + (tasks.some((t) => t.start !== null) ? ' has-times' : '')}>
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} showDate={showDate} />
      ))}
    </ul>
  );
}
