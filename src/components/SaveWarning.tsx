import { useSaveFailed } from '../store';

export function SaveWarning() {
  const failed = useSaveFailed();
  if (!failed) return null;
  return (
    <div className="save-warning" role="alert">
      <strong>Your latest changes aren't saved.</strong> This browser won't let the page store any more data.{' '}
      <a href="#/settings">Export a backup</a> so nothing gets lost when you close it.
    </div>
  );
}
