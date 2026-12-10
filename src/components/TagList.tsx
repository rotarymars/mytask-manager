import type { Tag, TaskType, TimeMode } from '../types';
import { modeStyle, tagStyle } from '../lib/colors';

interface Props {
  tags: Tag[];
  type?: TaskType | null;
  modes?: TimeMode[];
}

export function TagList({ tags, type, modes = [] }: Props) {
  const names = modes.map((m) => m.name).join(', ');
  return (
    <span className="tags">
      {type && <span className="type-label">{type.name}</span>}
      {tags.map((tag) => (
        <span key={tag.id} className="tag" style={tagStyle(tag.color)}>
          {tag.name}
        </span>
      ))}
      {modes.length > 0 && (
        <span className="mode-pips" title={`Can be done while ${names}`}>
          {modes.map((m) => (
            <span key={m.id} className="mode-pip" style={modeStyle(m.color)} />
          ))}
          <span className="sr-only">Can be done while {names}</span>
        </span>
      )}
    </span>
  );
}
