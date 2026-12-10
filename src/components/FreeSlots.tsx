import type { Task } from '../types';
import { useAppState } from '../store';
import { addDays, formatClock, formatShort, parseKey, todayKey } from '../lib/dates';
import { findSlots, roundUp, type Slot } from '../lib/plan';

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

function dayLabel(date: string, today: string) {
  if (date === today) return 'Today';
  if (date === addDays(today, 1)) return 'Tomorrow';
  return `${weekday.format(parseKey(date))} ${formatShort(date)}`;
}

interface Props {
  task: Pick<Task, 'id' | 'modeIds'>;
  length: number;
  from: string;
  date: string;
  start: number | null;
  deadline: string;
  onPick: (slot: Slot) => void;
}

export function FreeSlots({ task, length, from, date, start, deadline, onPick }: Props) {
  const state = useAppState();
  const today = todayKey();
  const now = new Date();
  const begin =
    from > today ? { date: from, minute: 0 } : { date: today, minute: roundUp(now.getHours() * 60 + now.getMinutes()) };
  const slots = findSlots(state, task, length, begin, today);
  const anyLate = deadline !== '' && slots.some((s) => s.date > deadline);

  return (
    <div className="free-slots">
      <span className="free-slots-label">Free time that fits</span>
      {slots.length === 0 && <span className="muted">Nothing free in these modes for the next two weeks.</span>}
      {slots.map((s) => {
        const late = deadline !== '' && s.date > deadline;
        return (
          <button
            key={`${s.date}-${s.start}`}
            type="button"
            className={'slot' + (late ? ' is-late' : '')}
            aria-pressed={s.date === date && s.start === start}
            onClick={() => onPick(s)}
          >
            {dayLabel(s.date, today)} {formatClock(s.start)}–{formatClock(s.end)}
            {late && <span className="sr-only">, after the deadline</span>}
          </button>
        );
      })}
      {anyLate && <span className="muted">Times in red are after the deadline.</span>}
    </div>
  );
}
