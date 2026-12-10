import { useRef, useState } from 'react';
import {
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  ChartNoAxesColumn,
  Inbox,
  Plus,
  Repeat,
  Search,
  Settings,
} from 'lucide-react';
import { useAppState, useLastExport } from '../store';
import { addTag } from '../actions';
import { navigate } from '../hooks/useRoute';
import { tagStyle } from '../lib/colors';
import { daysBetween, formatAgo, toKey, todayKey } from '../lib/dates';

const links = [
  { page: 'today', label: 'Today', icon: CalendarCheck },
  { page: 'week', label: 'Week', icon: CalendarRange },
  { page: 'inbox', label: 'Inbox', icon: Inbox },
  { page: 'routines', label: 'Routines', icon: Repeat },
  { page: 'modes', label: 'Modes', icon: CalendarClock },
  { page: 'stats', label: 'Stats', icon: ChartNoAxesColumn },
];

export function Sidebar({ page, param }: { page: string; param?: string }) {
  const state = useAppState();
  const inboxCount = state.tasks.filter((t) => !t.date && !t.done).length;
  const exportedAt = useLastExport();
  const backupDue =
    (state.tasks.length > 0 || state.routines.length > 0) &&
    (!exportedAt || daysBetween(toKey(new Date(exportedAt)), todayKey()) >= 7);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const cancelled = useRef(false);

  function finish() {
    const n = cancelled.current ? '' : name.trim().replace(/^#/, '');
    cancelled.current = false;
    setAdding(false);
    setName('');
    if (!n) return;
    const existing = state.tags.find((t) => t.name.toLowerCase() === n.toLowerCase());
    navigate(`/tags/${existing ? existing.id : addTag(n)}`);
  }

  return (
    <nav className="sidebar">
      <a className="brand" href="#/today">
        mytask
      </a>
      <ul className="nav">
        <li className="nav-search">
          <a href="#/search" className={page === 'search' ? 'active' : undefined}>
            <Search size={18} aria-hidden />
            <span className="label">Search</span>
            <kbd title="Press / to search">/</kbd>
          </a>
        </li>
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
      <div className="side-tags">
        <h2>
          Tags
          <button className="icon-btn" onClick={() => setAdding(true)} aria-label="New tag" title="New tag">
            <Plus size={15} />
          </button>
        </h2>
        <ul className="nav">
          {state.tags.map((tag) => (
            <li key={tag.id}>
              <a
                href={`#/tags/${tag.id}`}
                className={page === 'tags' && param === tag.id ? 'active' : undefined}
                style={tagStyle(tag.color)}
              >
                <span className="dot" aria-hidden />
                <span className="label">{tag.name}</span>
              </a>
            </li>
          ))}
          {adding && (
            <li>
              <input
                className="side-new-tag"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={finish}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') cancelled.current = true;
                  if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
                }}
                placeholder="Tag name"
                aria-label="Tag name"
                autoFocus
              />
            </li>
          )}
        </ul>
        {state.tags.length === 0 && !adding && (
          <p className="side-hint">Tags sort tasks into areas, like math or life.</p>
        )}
      </div>
      <a href="#/settings" className={'side-settings' + (page === 'settings' ? ' active' : '')}>
        <Settings size={18} aria-hidden />
        <span className="side-settings-text">
          <span className="label">Settings</span>
          {backupDue && (
            <span className="side-note">{exportedAt ? `Backed up ${formatAgo(exportedAt)}` : 'No backup yet'}</span>
          )}
        </span>
      </a>
    </nav>
  );
}
