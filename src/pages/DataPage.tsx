import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { setState, useAppState, useLastExport, markExported } from '../store';
import { backupJson, backupZip, download, readBackup, type Backup } from '../lib/backup';
import { emptyState } from '../lib/normalize';
import { mergeStates } from '../lib/merge';
import { formatAgo, todayKey } from '../lib/dates';
import { ImportDialog } from '../components/ImportDialog';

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

export function DataPage() {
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
        <h1>Data</h1>
        <p className="page-sub">Everything you add is kept in this browser only. Nothing is sent anywhere.</p>
      </header>

      <section className="panel">
        <h2 className="section-title">Back up</h2>
        <p>
          Download a backup now and then, so clearing your browser doesn't take your tasks with it. The zip file also
          has spreadsheets of your tasks and tracked time.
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

      <KeepSaved />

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

      <section className="panel">
        <h2 className="section-title">Start over</h2>
        <p>Delete every task, routine and tag in this browser. Export first if you might want them back.</p>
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
