import { useUI } from '../ui';
import { TaskEditor } from './TaskEditor';
import { RoutineEditor } from './RoutineEditor';

export function Dialogs() {
  const ui = useUI();
  return (
    <>
      {ui.editing && <TaskEditor key={JSON.stringify(ui.editing)} target={ui.editing} />}
      {ui.routine && <RoutineEditor key={ui.routine} id={ui.routine} />}
    </>
  );
}
