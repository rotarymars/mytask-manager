import type { Tag } from '../types';
import { formatTracked } from '../lib/dates';
import { tagStyle } from '../lib/colors';
import type { TagTime } from '../lib/tagTime';

function TagLabel({ tag }: { tag: Tag | null }) {
  if (!tag) return <span className="muted">No tag</span>;
  return (
    <a className="tag" href={`#/tags/${tag.id}`} style={tagStyle(tag.color)}>
      {tag.name}
    </a>
  );
}

function share(ms: number, total: number) {
  if (total <= 0 || ms <= 0) return '–';
  const pct = (ms / total) * 100;
  return pct < 1 ? '<1%' : `${Math.round(pct)}%`;
}

interface Props {
  data: TagTime;
  tags: Tag[];
  empty: string;
}

export function TagTimeTable({ data, tags, empty }: Props) {
  const { rows, total, multiTagged, running } = data;
  const most = Math.max(...rows.map((r) => r.ms), 1);
  const byId = new Map(tags.map((t) => [t.id, t]));
  if (rows.length === 0) return <p className="empty plain">{empty}</p>;
  return (
    <>
      <div className="table-wrap">
        <table className="stats-table tag-time">
          <thead>
            <tr>
              <th scope="col"></th>
              <th scope="col" className="bar-col">
                Time tracked
              </th>
              <th scope="col">Share</th>
              <th scope="col">Tasks</th>
              <th scope="col">Sessions</th>
              <th scope="col">Done</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const tag = row.tagId === null ? null : (byId.get(row.tagId) ?? null);
              return (
                <tr key={row.tagId ?? 'none'}>
                  <th scope="row">
                    <TagLabel tag={tag} />
                  </th>
                  <td className="bar-col">
                    <div className="bar-cell">
                      <span className="avg">{formatTracked(row.ms)}</span>
                      <span className="bar-track" aria-hidden>
                        <span
                          className="bar"
                          style={{ ...(tag ? tagStyle(tag.color) : {}), width: `${(row.ms / most) * 100}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td className="muted">{share(row.ms, total)}</td>
                  <td>{row.tasks}</td>
                  <td>{row.sessions}</td>
                  <td>{row.done}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {multiTagged > 0 && (
        <p className="stats-note">
          {multiTagged === 1
            ? '1 task has more than one tag and counts'
            : `${multiTagged} tasks have more than one tag and count`}{' '}
          in full under each, so the rows add up to more than the {formatTracked(total)} tracked and the shares to more
          than 100%.
        </p>
      )}
      {running && <p className="stats-note">Includes the time on timers that are running now.</p>}
    </>
  );
}
