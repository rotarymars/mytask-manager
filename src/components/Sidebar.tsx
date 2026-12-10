import { ChartNoAxesColumn, CalendarCheck, CalendarRange, Inbox, Repeat } from 'lucide-react';
import { useAppState } from '../store';

const links = [
  { page: 'today', label: 'Today', icon: CalendarCheck },
  { page: 'week', label: 'Week', icon: CalendarRange },
  { page: 'inbox', label: 'Inbox', icon: Inbox },
  { page: 'routines', label: 'Routines', icon: Repeat },
  { page: 'stats', label: 'Stats', icon: ChartNoAxesColumn },
];

export function Sidebar({ page }: { page: string }) {
  const state = useAppState();
  const inboxCount = state.tasks.filter((t) => !t.date && !t.done).length;

  return (
    <nav className="sidebar">
      <a className="brand" href="#/today">
        mytask
      </a>
      <ul className="nav">
        {links.map(({ page: p, label, icon: Icon }) => (
          <li key={p}>
            <a href={`#/${p}`} className={page === p ? 'active' : undefined}>
              <Icon size={18} aria-hidden />
              <span className="label">{label}</span>
              {p === 'inbox' && inboxCount > 0 && <span className="count">{inboxCount}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
