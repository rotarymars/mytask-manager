import { describe, expect, it } from 'vitest';
import { findType, typeName } from './taskTypes';

const types = [
  { id: 'p', name: 'Problem set', updatedAt: 0 },
  { id: 'f', name: 'Follow-up', updatedAt: 0 },
];

describe('findType', () => {
  it('ignores case, dashes and underscores', () => {
    expect(findType(types, 'problem-set')?.id).toBe('p');
    expect(findType(types, ' PROBLEM_SET ')?.id).toBe('p');
    expect(findType(types, 'follow up')?.id).toBe('f');
    expect(findType(types, 'problems')).toBeUndefined();
  });
});

describe('typeName', () => {
  it('turns dashes and underscores into spaces', () => {
    expect(typeName('problem-set')).toBe('problem set');
    expect(typeName('lab_report')).toBe('lab report');
  });
});
