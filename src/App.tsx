import { useRoute } from './hooks/useRoute';
import { isDateKey } from './lib/dates';
import { useToday } from './hooks/useToday';
import { Sidebar } from './components/Sidebar';
import { Dialogs } from './components/Dialogs';
import { TimerBar } from './components/TimerBar';
import { SaveWarning } from './components/SaveWarning';
import { DayPage } from './pages/DayPage';
import { InboxPage } from './pages/InboxPage';
import { RoutinesPage } from './pages/RoutinesPage';
import { WeekPage } from './pages/WeekPage';
import { StatsPage } from './pages/StatsPage';
import { TagPage } from './pages/TagPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  const [page = 'today', param] = useRoute();
  const today = useToday();
  const day = isDateKey(param) ? param : today;

  function content() {
    switch (page) {
      case 'inbox':
        return <InboxPage />;
      case 'routines':
        return <RoutinesPage />;
      case 'week':
        return <WeekPage date={day} />;
      case 'stats':
        return <StatsPage />;
      case 'tags':
        return <TagPage id={param ?? ''} />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DayPage key={day} date={day} />;
    }
  }

  return (
    <div className="app">
      <Sidebar page={page === 'day' && day === today ? 'today' : page} param={param} />
      <main className="main">
        <SaveWarning />
        <TimerBar />
        {content()}
      </main>
      <Dialogs />
    </div>
  );
}
