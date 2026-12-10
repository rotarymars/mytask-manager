import { useDeferredValue, useMemo, useState } from 'react';
import { Repeat, Search } from 'lucide-react';
import { useAppState } from '../store';
import { openRoutine } from '../ui';
import { describeRepeat } from '../lib/routines';
import { isEmpty, parseQuery, searchRoutines, searchTasks } from '../lib/search';
import { TaskList, type Match } from '../components/TaskList';
import { TagList } from '../components/TagList';
import { Highlight } from '../components/Highlight';

const FIRST_DONE = 20;

export function SearchPage({ initial }: { initial: string }) {
  const state = useAppState();
  const [text, setText] = useState(initial);
  const [allDone, setAllDone] = useState(false);
  const query = useMemo(() => parseQuery(text), [text]);
  const deferred = useDeferredValue(query);
  const blank = isEmpty(deferred);
  const tasks = useMemo(() => (blank ? [] : searchTasks(state, deferred)), [state, deferred, blank]);
  const routines = useMemo(() => (blank ? [] : searchRoutines(state, deferred)), [state, deferred, blank]);
  const matches = new Map<string, Match>(
    tasks.map((h) => [h.item.id, { words: deferred.words, snippet: h.snippet, inComment: h.inComment }]),
  );
  const open = tasks.filter((h) => !h.item.done).map((h) => h.item);
  const done = tasks.filter((h) => h.item.done).map((h) => h.item);

  function change(value: string) {
    setText(value);
    setAllDone(false);
    const hash = value.trim() ? `#/search/${encodeURIComponent(value.trim())}` : '#/search';
    history.replaceState(null, '', hash);
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Search</h1>
        <p className="page-sub">Every task, finished or not, with its notes and comments.</p>
      </header>
      <div className="sheet">
        <form className="search-box" role="search" onSubmit={(e) => e.preventDefault()}>
          <Search size={18} aria-hidden />
          <input
            type="search"
            className="search-input"
            value={text}
            onChange={(e) => change(e.target.value)}
            placeholder="Search"
            aria-label="Search tasks"
            autoFocus
          />
        </form>
        {blank ? (
          <p className="empty">
            Type any word from a task, its notes or its comments. Narrow it down with #tag, /type, @mode, is:open or
            is:done.
          </p>
        ) : tasks.length + routines.length === 0 ? (
          <p className="empty">Nothing matches “{text.trim()}”.</p>
        ) : (
          <>
            {open.length > 0 && (
              <section>
                <h2 className="sheet-heading">Open ({open.length})</h2>
                <TaskList tasks={open} flat showDate matches={matches} />
              </section>
            )}
            {routines.length > 0 && (
              <section>
                <h2 className="sheet-heading">Routines ({routines.length})</h2>
                <ul className="task-list">
                  {routines.map(({ item: r, snippet }) => (
                    <li key={r.id} className="task">
                      <span className="check routine-mark">
                        <Repeat size={15} aria-hidden />
                      </span>
                      <button className="task-title" onClick={() => openRoutine(r.id)}>
                        <span className="task-text">
                          <span className="title-text">
                            <Highlight text={r.title} words={deferred.words} />
                          </span>
                          <span className="task-notes">
                            {snippet ? (
                              <Highlight text={snippet} words={deferred.words} />
                            ) : (
                              describeRepeat(r.repeat, state.settings.weekStart)
                            )}
                          </span>
                        </span>
                      </button>
                      <TagList
                        tags={state.tags.filter((t) => r.tagIds.includes(t.id))}
                        type={state.types.find((t) => t.id === r.typeId)}
                        modes={state.modes.filter((m) => r.modeIds.includes(m.id))}
                      />
                      <span className="task-meta">{r.active ? '' : 'Paused'}</span>
                      <span />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {done.length > 0 && (
              <section>
                <h2 className="sheet-heading">Finished ({done.length})</h2>
                <TaskList tasks={allDone ? done : done.slice(0, FIRST_DONE)} flat showDate matches={matches} />
                {!allDone && done.length > FIRST_DONE && (
                  <button className="link-btn show-more" onClick={() => setAllDone(true)}>
                    Show all {done.length}
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
