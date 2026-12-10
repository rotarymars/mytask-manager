import { useAppState } from '../store';
import { addTask } from '../actions';
import { QuickAdd } from '../components/QuickAdd';
import { TaskList } from '../components/TaskList';

export function InboxPage() {
  const state = useAppState();
  const tasks = state.tasks.filter((t) => !t.date);
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  return (
    <div className="page">
      <header className="page-head">
        <h1>Inbox</h1>
        <p className="page-sub">Tasks without a day</p>
      </header>
      <div className="sheet">
        <QuickAdd onAdd={(title) => addTask({ title })} placeholder="Add to inbox" />
        <TaskList tasks={open} empty="Inbox is empty." />
        {done.length > 0 && (
          <details className="sheet-section">
            <summary>Completed ({done.length})</summary>
            <TaskList tasks={done} />
          </details>
        )}
      </div>
    </div>
  );
}
