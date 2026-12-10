import type { TaskType } from '../types';

export function TypeLabel({ type }: { type: TaskType }) {
  return (
    <a className="type-label" href={`#/types/${type.id}`}>
      {type.name}
    </a>
  );
}
