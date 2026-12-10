import type { TaskType } from '../types';

const key = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');

export const typeName = (raw: string) => raw.replace(/[_-]+/g, ' ').trim();

export function findType(types: TaskType[], name: string) {
  const k = key(name);
  return types.find((t) => key(t.name) === k);
}
