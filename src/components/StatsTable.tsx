import { formatDuration } from '../lib/dates';
import { describeEstimate, type Summary } from '../lib/stats';
import { tagStyle } from '../lib/colors';

export interface Row {
  key: string;
  label: React.ReactNode;
  summary: Summary;
  color?: string;
}

interface Props {
  rows: Row[];
  caption: string;
  empty: string;
  children?: React.ReactNode;
}

export function StatsTable({ rows, caption, empty, children }: Props) {
  const longest = Math.max(...rows.map((r) => r.summary.avg), 1);
  return (
    <section className="stats-section">
      <h2 className="section-title">{caption}</h2>
      {rows.length === 0 ? (
        <p className="empty plain">{empty}</p>
      ) : (
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th scope="col"></th>
                <th scope="col">Done</th>
                <th scope="col" className="bar-col">
                  Average
                </th>
                <th scope="col">Median</th>
                <th scope="col">Range</th>
                <th scope="col">Total</th>
                <th scope="col">Estimates</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, label, summary: s, color }) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  <td>{s.count}</td>
                  <td className="bar-col">
                    <div className="bar-cell">
                      <span className="avg">{formatDuration(s.avg)}</span>
                      <span className="bar-track" aria-hidden>
                        <span
                          className="bar"
                          style={{ ...(color ? tagStyle(color) : {}), width: `${(s.avg / longest) * 100}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td>{formatDuration(s.median)}</td>
                  <td className="muted">
                    {formatDuration(s.min)}–{formatDuration(s.max)}
                  </td>
                  <td>{formatDuration(s.total)}</td>
                  <td className="muted">{describeEstimate(s.estimateRatio) || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {children}
    </section>
  );
}
