import { useRoute } from './hooks/useRoute';
import { isDateKey } from './lib/dates';
import { useToday } from './hooks/useToday';
import { Sidebar } from './components/Sidebar';
import { Dialogs } from './components/Dialogs';
import { TimerBar } from './components/TimerBar';
import { DayPage } from './pages/DayPage';
import { InboxPage } from './pages/InboxPage';

export default function App() {
  const [page = 'today', param] = useRoute();
  const today = useToday();
  const day = page === 'day' && isDateKey(param) ? param : today;

  return (
    <div className="app">
      <Sidebar page={page === 'day' && day === today ? 'today' : page} />
      <main className="main">
        <TimerBar />
        {page === 'inbox' ? <InboxPage /> : <DayPage key={day} date={day} />}
      </main>
      <Dialogs />
    </div>
  );
}
