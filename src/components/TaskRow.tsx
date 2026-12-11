import { ChevronDown, ChevronRight, MessageSquare, Pause, Play, Repeat } from 'lucide-react';
import type { Task } from '../types';
import { startTimer, stopTimer, toggleDone } from '../actions';
import { askDuration, dnd, openTask, toggleFolded } from '../ui';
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
import { describePlan } from '../lib/timers';
import { progress } from '../lib/subtasks';
import { useAppState } from '../store';
import { useNow } from '../hooks/useNow';
import { TagList } from './TagList';
import { Highlight } from './Highlight';
import type { Match } from './TaskList';

interface Props {
  task: Task;
  showDate?: boolean;
  depth?: number;
  under?: Task;
  fold?: boolean;
  match?: Match;
}

export function TaskRow({ task, showDate, depth = 0, under, fold, match }: Props) {
  const { tasks, tags, types, modes, timers, settings } = useAppState();
  const running = timers.some((t) => t.taskId === task.id);
  const now = useNow(1000, running);
  const taskTags = tags.filter((t) => task.tagIds.includes(t.id) && !under?.tagIds.includes(t.id));
  const taskModes = modes.filter((m) => task.modeIds.includes(m.id) && !under?.modeIds.includes(m.id));
  const taskType = types.find((t) => t.id === task.typeId);
  const tracked = trackedMs(task, timers, now);
  const today = todayKey();
  const due = !task.done && task.deadline ? task.deadline : null;
  const sub = progress(tasks, task.id);
  const parent = depth === 0 && task.parentId ? tasks.find((t) => t.id === task.parentId) : undefined;
  const plan = !task.done && task.asPlanned && tracked === 0 ? describePlan(task) : null;

  let meta = '';
  if (running) meta = formatElapsed(tracked);
  else if (tracked > 0) meta = formatTracked(tracked) + (task.estimate ? ` / ${formatDuration(task.estimate)}` : '');
  else if (task.estimate) meta = `~${formatDuration(task.estimate)}`;

  return (
    <div
      className={'task' + (task.done ? ' is-done' : '') + (running ? ' is-running' : '') + (depth ? ' is-sub' : '')}
      style={depth ? ({ '--depth': depth } as React.CSSProperties) : undefined}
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
      <label className="check" title={plan ? `Logs ${plan} when checked off` : undefined}>
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => {
            toggleDone(task.id);
            if (!task.done && tracked === 0 && !plan && settings.askDuration) askDuration(task.id);
          }}
          aria-label={task.done ? 'Mark as not done' : plan ? `Mark as done and log ${plan}` : 'Mark as done'}
        />
      </label>
      <button className="task-title" onClick={() => openTask(task.id)}>
        <span className="task-when">{task.start !== null ? formatClock(task.start) : ''}</span>
        <span className="task-text">
          <span className="title-line">
            <span className="title-text">
              {match ? <Highlight text={task.title} words={match.words} /> : task.title}
            </span>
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
          {(task.notes || (showDate && task.date) || due || parent || match?.snippet) && (
            <span className="task-notes">
              {showDate && task.date && (
                <span className={'task-date' + (!task.done && task.date < today ? ' is-late' : '')}>
                  {formatShort(task.date)}
                </span>
              )}
              {parent && <span className="task-parent">in {parent.title}</span>}
              {due && (
                <span className={'task-due' + (due <= today ? ' is-late' : due <= addDays(today, 2) ? ' is-soon' : '')}>
                  {formatDue(due, today)}
                </span>
              )}
              {match?.snippet ? (
                <>
                  {match.inComment && <MessageSquare className="snippet-icon" size={11} aria-label="Comment" />}
                  <Highlight text={match.snippet} words={match.words} />
                </>
              ) : (
                task.notes
              )}
            </span>
          )}
        </span>
      </button>
      <TagList tags={taskTags} type={taskType} modes={taskModes} />
      <span className="task-meta">
        {sub.total > 0 &&
          (fold !== undefined ? (
            <button
              className="sub-toggle"
              onClick={() => toggleFolded(task.id)}
              aria-expanded={fold}
              title={fold ? 'Hide sub-tasks' : 'Show sub-tasks'}
            >
              {fold ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
              <span aria-hidden>
                {sub.done}/{sub.total}
              </span>
              <span className="sr-only">
                Sub-tasks, {sub.done} of {sub.total} done
              </span>
            </button>
          ) : (
            <span className="sub-count" title="Sub-tasks done">
              <span aria-hidden>
                {sub.done}/{sub.total}
              </span>
              <span className="sr-only">
                Sub-tasks, {sub.done} of {sub.total} done
              </span>
            </span>
          ))}
        {meta}
      </span>
      {task.done ? (
        <span />
      ) : (
        <button
          className="icon-btn task-timer"
          onClick={() => (running ? stopTimer(task.id) : startTimer(task.id))}
          aria-label={running ? 'Stop timer' : 'Start timer'}
          title={running ? 'Stop timer' : 'Start timer'}
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
        </button>
      )}
    </div>
  );
}
