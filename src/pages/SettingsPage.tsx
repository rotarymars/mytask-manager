import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { setState, useAppState, useLastExport, markExported } from '../store';
import { updateSettings } from '../actions';
import { backupJson, backupZip, download, readBackup, type Backup } from '../lib/backup';
import { emptyState } from '../lib/normalize';
import { mergeStates } from '../lib/merge';
import { formatAgo, formatClock, todayKey } from '../lib/dates';
import { ImportDialog } from '../components/ImportDialog';

const HOURS = Array.from({ length: 25 }, (_, h) => h);

const THEMES = [
  ['system', 'Match device'],
  ['light', 'Light'],
  ['dark', 'Dark'],
] as const;

function Preferences() {
  const { settings } = useAppState();
  return (
    <section className="panel">
      <h2 className="section-title">Preferences</h2>
      <div className="setting">
        <span id="week-start">Weeks start on</span>
        <div className="segmented" role="radiogroup" aria-labelledby="week-start">
          {(
            [
              [1, 'Monday'],
              [0, 'Sunday'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={settings.weekStart === value}
              onClick={() => updateSettings({ weekStart: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="setting">
        <span>Timeline hours</span>
        <span className="hour-range">
          <select
            aria-label="Timeline starts at"
            value={settings.dayStart}
            onChange={(e) => updateSettings({ dayStart: +e.target.value })}
          >
            {HOURS.slice(0, settings.dayEnd).map((h) => (
              <option key={h} value={h}>
                {formatClock(h * 60)}
              </option>
            ))}
          </select>
          to
          <select
            aria-label="Timeline ends at"
            value={settings.dayEnd}
            onChange={(e) => updateSettings({ dayEnd: +e.target.value })}
          >
            {HOURS.slice(settings.dayStart + 1).map((h) => (
              <option key={h} value={h}>
                {formatClock(h * 60)}
              </option>
            ))}
          </select>
        </span>
      </div>
      <p className="muted">Anything you reserve outside these hours still shows. The timeline stretches to fit it.</p>
      <label className="setting">
        <span>Ask how long a task took when you check it off without the timer</span>
        <input
          type="checkbox"
          className="switch"
          checked={settings.askDuration}
          onChange={(e) => updateSettings({ askDuration: e.target.checked })}
        />
      </label>
      <div className="setting">
        <span id="theme">Theme</span>
        <div className="segmented" role="radiogroup" aria-labelledby="theme">
          {THEMES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={settings.theme === value}
              onClick={() => updateSettings({ theme: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function KeepSaved() {
  const supported = typeof navigator.storage?.persist === 'function';
  const [persisted, setPersisted] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (supported) navigator.storage.persisted().then(setPersisted, () => {});
  }, [supported]);

  async function ask() {
    setPersisted(await navigator.storage.persist().catch(() => false));
    setAsked(true);
  }

  return (
    <section className="panel">
      <h2 className="section-title">Keep it saved</h2>
      {persisted ? (
        <p>This browser has agreed to keep your data until you clear it yourself.</p>
      ) : (
        <>
          <p>Browsers can clear saved data on their own, for example when the device runs low on space.</p>
          {supported && (
            <div className="actions">
              <button className="btn" onClick={ask}>
                Ask the browser to keep it
              </button>
              {asked && (
                <span className="muted">
                  Not allowed yet. Some browsers only agree after you bookmark or install it.
                </span>
              )}
            </div>
          )}
        </>
      )}
      <p className="muted">
        Safari also deletes data from sites you haven't opened for seven days. On iPhone and iPad, add this page to your
        Home Screen and use it from there. That copy has its own storage, so move your tasks into it with a backup.
      </p>
    </section>
  );
}

export function SettingsPage() {
  const state = useAppState();
  const exportedAt = useLastExport();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  function exportZip() {
    download(`mytask-${todayKey()}.zip`, backupZip(state), 'application/zip');
    markExported();
  }

  function exportJson() {
    download(`mytask-${todayKey()}.json`, backupJson(state), 'application/json');
    markExported();
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPending(await readBackup(file));
      setMessage(null);
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'This file could not be read.', error: true });
    }
  }

  function replace() {
    if (!pending) return;
    setState(() => pending.state);
    setPending(null);
    setMessage({ text: 'Backup loaded. Your previous data was replaced.' });
  }

  function merge() {
    if (!pending) return;
    setState((s) => mergeStates(s, pending.state));
    setPending(null);
    setMessage({ text: 'Backup merged into your data.' });
  }

  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Settings</h1>
        <p className="page-sub">Everything you add is kept in this browser only. Nothing is sent anywhere.</p>
      </header>

      <section className="panel">
        <h2 className="section-title">Back up</h2>
        <p>
          Download a backup now and then, so clearing your browser doesn't take your tasks with it. The zip file also
          has spreadsheets of your tasks, tracked time and comments.
        </p>
        <div className="actions">
          <button className="btn btn-primary" onClick={exportZip}>
            <Download size={16} aria-hidden /> Export .zip
          </button>
          <button className="btn" onClick={exportJson}>
            Export .json
          </button>
          <span className="muted">{exportedAt ? `Last backup ${formatAgo(exportedAt)}` : 'No backup yet'}</span>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">Restore</h2>
        <p>
          Load a .zip or .json backup to restore your tasks or bring them over from another device. You can merge it
          with what's here or replace everything.
        </p>
        <div className="actions">
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={16} aria-hidden /> Import a backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".zip,.json,application/zip,application/json"
            onChange={pick}
            hidden
          />
        </div>
        {message && (
          <p className={'notice' + (message.error ? ' is-error' : '')} role="status">
            {message.text}
          </p>
        )}
      </section>

      <Preferences />
      <KeepSaved />

      <section className="panel">
        <h2 className="section-title">Start over</h2>
        <p>
          Delete every task, routine, tag, type and time mode in this browser. Export first if you might want them back.
        </p>
        <div className="actions">
          <button
            className="btn btn-danger"
            onClick={() => {
              if (!confirmWipe) return setConfirmWipe(true);
              setState(() => emptyState());
              setConfirmWipe(false);
              setMessage(null);
            }}
          >
            {confirmWipe ? 'Click again to delete everything' : 'Delete all data'}
          </button>
        </div>
      </section>

      {pending && (
        <ImportDialog
          backup={pending}
          current={state}
          onMerge={merge}
          onReplace={replace}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
