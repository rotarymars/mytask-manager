import type { TaskType } from '../types';

export function TypeLabel({ type }: { type: TaskType }) {
  return <span className="type-label">{type.name}</span>;
}
