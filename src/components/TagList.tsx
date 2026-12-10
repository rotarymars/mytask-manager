import type { Tag } from '../types';
import { tagStyle } from '../lib/colors';

export function TagList({ tags }: { tags: Tag[] }) {
  if (tags.length === 0) return null;
  return (
    <span className="tags">
      {tags.map((tag) => (
        <span key={tag.id} className="tag" style={tagStyle(tag.color)}>
          {tag.name}
        </span>
      ))}
    </span>
  );
}
