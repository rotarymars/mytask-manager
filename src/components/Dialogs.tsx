import { useUI } from '../ui';
import { TaskEditor } from './TaskEditor';

export function Dialogs() {
  const ui = useUI();
  return ui.editing ? <TaskEditor key={JSON.stringify(ui.editing)} target={ui.editing} /> : null;
}
