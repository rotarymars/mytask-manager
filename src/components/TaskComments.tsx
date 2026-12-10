import { useState } from 'react';
import { X } from 'lucide-react';
import type { Task } from '../types';
import { deleteComment } from '../actions';
import { addDays, formatClockTime, formatShort, toKey, todayKey } from '../lib/dates';

function when(at: number) {
  const day = toKey(new Date(at));
  const today = todayKey();
  const label = day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : formatShort(day);
  return `${label} ${formatClockTime(at)}`;
}

interface Props {
  task: Task;
  text: string;
  onText: (text: string) => void;
  onPost: () => void;
}

export function TaskComments({ task, text, onText, onPost }: Props) {
  const [confirm, setConfirm] = useState<string | null>(null);

  return (
    <section className="comments">
      <h3>Comments {task.comments.length > 0 && <span>{task.comments.length}</span>}</h3>
      {task.comments.length > 0 && (
        <ul className="comment-list">
          {task.comments.map((c) => (
            <li key={c.id}>
              <time dateTime={new Date(c.at).toISOString()}>{when(c.at)}</time>
              <p>{c.text}</p>
              <button
                type="button"
                className={confirm === c.id ? 'link-btn comment-confirm' : 'icon-btn'}
                onClick={() => {
                  if (confirm !== c.id) return setConfirm(c.id);
                  deleteComment(task.id, c.id);
                  setConfirm(null);
                }}
                onBlur={() => setConfirm((x) => (x === c.id ? null : x))}
                aria-label={confirm === c.id ? 'Click again to delete this comment' : 'Delete comment'}
              >
                {confirm === c.id ? 'Delete?' : <X size={14} />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="comment-new">
        <textarea
          value={text}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            onPost();
          }}
          rows={1}
          placeholder="Write a comment"
          aria-label="Write a comment"
        />
        <button type="button" className="btn" onClick={onPost} disabled={!text.trim()}>
          Comment
        </button>
      </div>
    </section>
  );
}
