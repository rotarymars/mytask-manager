import type { AppState } from '../types';
import type { Backup } from '../lib/backup';
import { Modal } from './Modal';

interface Props {
  backup: Backup;
  current: AppState;
  onMerge: () => void;
  onReplace: () => void;
  onCancel: () => void;
}

const fmt = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function counts(s: AppState) {
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  return [
    n(s.tasks.length, 'task'),
    n(s.routines.length, 'routine'),
    n(s.tags.length, 'tag'),
    n(s.types.length, 'type'),
    n(s.modes.length, 'time mode'),
  ].join(', ');
}

export function ImportDialog({ backup, current, onMerge, onReplace, onCancel }: Props) {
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
        <ul className="choices">
          <li>
            <strong>Merge</strong> keeps everything from both sides except what you deleted, including removed time
            entries. When a task was changed in both places, the newer change wins, and tracked time from both is kept.
            Use this when you move between devices.
          </li>
          <li>
            <strong>Replace</strong> removes what's in this browser now and loads only the backup.
          </li>
        </ul>
        <footer className="editor-actions">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-danger" onClick={onReplace}>
            Replace
          </button>
          <button type="button" className="btn btn-primary" onClick={onMerge}>
            Merge
          </button>
        </footer>
      </div>
    </Modal>
  );
}
