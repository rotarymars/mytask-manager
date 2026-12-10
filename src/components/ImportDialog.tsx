import type { AppState } from '../types';
import type { Backup } from '../lib/backup';
import { Modal } from './Modal';

interface Props {
  backup: Backup;
  current: AppState;
  onReplace: () => void;
  onCancel: () => void;
}

const fmt = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function counts(s: AppState) {
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  return `${n(s.tasks.length, 'task')}, ${n(s.routines.length, 'routine')}, ${n(s.tags.length, 'tag')}`;
}

export function ImportDialog({ backup, current, onReplace, onCancel }: Props) {
  return (
    <Modal label="Import backup" onClose={onCancel}>
      <div className="editor">
        <h2 className="dialog-title">Import this backup?</h2>
        <dl className="compare">
          <div>
            <dt>In the file</dt>
            <dd>{counts(backup.state)}</dd>
            {backup.exportedAt && <dd className="muted">Exported {fmt.format(new Date(backup.exportedAt))}</dd>}
          </div>
          <div>
            <dt>In this browser now</dt>
            <dd>{counts(current)}</dd>
          </div>
        </dl>
        <p className="hint">Replacing removes everything that's in this browser now and loads the backup instead.</p>
        <footer className="editor-actions">
          <span className="spacer" />
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={onReplace}>
            Replace my data
          </button>
        </footer>
      </div>
    </Modal>
  );
}
