import { useLayoutEffect } from 'react';
import { Search } from 'lucide-react';
import type { Theme } from './types';
import { useAppState } from './store';
import { useRoute } from './hooks/useRoute';
import { isDateKey } from './lib/dates';
import { useToday } from './hooks/useToday';
import { Sidebar } from './components/Sidebar';
import { Dialogs } from './components/Dialogs';
import { TimerBar } from './components/TimerBar';
import { SaveWarning } from './components/SaveWarning';
import { DurationPrompt } from './components/DurationPrompt';
import { DayPage } from './pages/DayPage';
import { InboxPage } from './pages/InboxPage';
import { RoutinesPage } from './pages/RoutinesPage';
import { ModesPage } from './pages/ModesPage';
import { WeekPage } from './pages/WeekPage';
import { StatsPage } from './pages/StatsPage';
import { TagPage } from './pages/TagPage';
import { TagTimePage } from './pages/TagTimePage';
import { TypePage } from './pages/TypePage';
import { SettingsPage } from './pages/SettingsPage';
import { SearchPage } from './pages/SearchPage';
import { useSearchKey } from './hooks/useSearchKey';

function useTheme(theme: Theme) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      const scheme = meta.dataset.scheme;
      meta.media = theme === 'system' ? `(prefers-color-scheme: ${scheme})` : theme === scheme ? 'all' : 'not all';
    });
  }, [theme]);
}

function decode(param = '') {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

export default function App() {
  const [page = 'today', param] = useRoute();
  useTheme(useAppState().settings.theme);
  const today = useToday();
  useSearchKey();
  const day = isDateKey(param) ? param : today;
  const active = page === 'types' ? 'stats' : page === 'day' && day === today ? 'today' : page;

  function content() {
    switch (page) {
      case 'inbox':
        return <InboxPage />;
      case 'routines':
        return <RoutinesPage />;
      case 'modes':
        return <ModesPage date={isDateKey(param) ? param : null} />;
      case 'week':
        return <WeekPage date={day} />;
      case 'stats':
        return param === 'tags' ? <TagTimePage /> : <StatsPage />;
      case 'tags':
        return <TagPage id={param ?? ''} />;
      case 'types':
        return <TypePage id={param ?? ''} />;
      case 'settings':
        return <SettingsPage />;
      case 'search':
        return <SearchPage initial={decode(param)} />;
      default:
        return <DayPage key={day} date={day} />;
    }
  }

  return (
    <div className="app">
      <Sidebar page={active} param={param} />
      <main className="main">
        <header className="phone-bar">
          <a className="brand" href="#/today">
            mytask
          </a>
          <a className="icon-btn" href="#/search" aria-label="Search">
            <Search size={19} />
          </a>
        </header>
        <SaveWarning />
        <TimerBar />
        {content()}
      </main>
      <DurationPrompt />
      <Dialogs />
    </div>
  );
}
