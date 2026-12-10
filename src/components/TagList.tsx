import type { Tag, TaskType } from '../types';
import { tagStyle } from '../lib/colors';

export function TagList({ tags, type }: { tags: Tag[]; type?: TaskType | null }) {
  return (
    <span className="tags">
      {type && <span className="type-label">{type.name}</span>}
      {tags.map((tag) => (
        <span key={tag.id} className="tag" style={tagStyle(tag.color)}>
          {tag.name}
        </span>
      ))}
    </span>
  );
}
