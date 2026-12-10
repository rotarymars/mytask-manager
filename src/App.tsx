import { useRoute } from './hooks/useRoute';
import { todayKey } from './lib/dates';
import { Sidebar } from './components/Sidebar';
import { Dialogs } from './components/Dialogs';
import { DayPage } from './pages/DayPage';
import { InboxPage } from './pages/InboxPage';

export default function App() {
  const [page = 'today'] = useRoute();

  return (
    <div className="app">
      <Sidebar page={page} />
      <main className="main">{page === 'inbox' ? <InboxPage /> : <DayPage date={todayKey()} />}</main>
      <Dialogs />
    </div>
  );
}
