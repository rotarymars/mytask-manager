import { useState } from 'react';
import { useAppState } from './store';
import { addTask, deleteTask, toggleDone } from './actions';
import { todayKey } from './lib/dates';

export default function App() {
  const state = useAppState();
  const [title, setTitle] = useState('');
  const today = todayKey();
  const tasks = state.tasks.filter((t) => t.date === today);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    addTask({ title: title.trim(), date: today });
    setTitle('');
  }

  return (
    <main>
      <h1>Today</h1>
      <form onSubmit={submit}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" />
      </form>
      <ul className="tasks">
        {tasks.map((t) => (
          <li key={t.id} className={t.done ? 'done' : ''}>
            <input type="checkbox" checked={t.done} onChange={() => toggleDone(t.id)} />
            <span>{t.title}</span>
            <button onClick={() => deleteTask(t.id)}>×</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
