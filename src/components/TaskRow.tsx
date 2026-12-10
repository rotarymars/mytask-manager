import { MessageSquare, Pause, Play, Repeat } from 'lucide-react';
import type { Task } from '../types';
import { startTimer, stopTimer, toggleDone } from '../actions';
import { askDuration, dnd, openTask } from '../ui';
import {
  addDays,
  formatClock,
  formatDue,
  formatDuration,
  formatElapsed,
  formatShort,
  formatTracked,
  todayKey,
} from '../lib/dates';
import { trackedMs } from '../lib/stats';
import { useAppState } from '../store';
import { useNow } from '../hooks/useNow';
import { TagList } from './TagList';

export function TaskRow({ task, showDate }: { task: Task; showDate?: boolean }) {
  const { tags, types, modes, timer, settings } = useAppState();
  const running = timer?.taskId === task.id;
  const now = useNow(1000, running);
  const taskTags = tags.filter((t) => task.tagIds.includes(t.id));
  const taskType = types.find((t) => t.id === task.typeId);
  const tracked = trackedMs(task, timer, now);
  const today = todayKey();
  const due = !task.done && task.deadline ? task.deadline : null;

  let meta = '';
  if (running) meta = formatElapsed(tracked);
  else if (tracked > 0) meta = formatTracked(tracked) + (task.estimate ? ` / ${formatDuration(task.estimate)}` : '');
  else if (task.estimate) meta = `~${formatDuration(task.estimate)}`;

  return (
    <li
      className={'task' + (task.done ? ' is-done' : '') + (running ? ' is-running' : '')}
      draggable={!task.done}
      onDragStart={(e) => {
        dnd.taskId = task.id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.title);
      }}
      onDragEnd={() => {
        dnd.taskId = null;
      }}
    >
      <label className="check">
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => {
            toggleDone(task.id);
            if (!task.done && tracked === 0 && settings.askDuration) askDuration(task.id);
          }}
          aria-label={task.done ? 'Mark as not done' : 'Mark as done'}
        />
      </label>
      <button className="task-title" onClick={() => openTask(task.id)}>
        <span className="task-when">{task.start !== null ? formatClock(task.start) : ''}</span>
        <span className="task-text">
          <span className="title-line">
            <span className="title-text">{task.title}</span>
            {task.routineId && <Repeat className="routine-icon" size={13} aria-label="Routine" />}
            {task.comments.length > 0 && (
              <span className="comment-count" title="Comments">
                <MessageSquare size={12} aria-hidden />
                <span aria-hidden>{task.comments.length}</span>
                <span className="sr-only">
                  , {task.comments.length} {task.comments.length === 1 ? 'comment' : 'comments'}
                </span>
              </span>
            )}
          </span>
          {(task.notes || (showDate && task.date) || due) && (
            <span className="task-notes">
              {showDate && task.date && <span className="task-date">{formatShort(task.date)}</span>}
              {due && (
                <span className={'task-due' + (due <= today ? ' is-late' : due <= addDays(today, 2) ? ' is-soon' : '')}>
                  {formatDue(due, today)}
                </span>
              )}
              {task.notes}
            </span>
          )}
        </span>
      </button>
      <TagList tags={taskTags} type={taskType} modes={modes.filter((m) => task.modeIds.includes(m.id))} />
      <span className="task-meta">{meta}</span>
      {task.done ? (
        <span />
      ) : (
        <button
          className="icon-btn task-timer"
          onClick={() => (running ? stopTimer() : startTimer(task.id))}
          aria-label={running ? 'Stop timer' : 'Start timer'}
          title={running ? 'Stop timer' : 'Start timer'}
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
        </button>
      )}
    </li>
  );
}
