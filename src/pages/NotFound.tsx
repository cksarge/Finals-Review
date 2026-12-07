import { Link } from 'react-router-dom';

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <div className="page empty">
      <div className="empty-icon">🧭</div>
      <h1>That {what} doesn't exist</h1>
      <p className="muted">It may have been renamed or removed.</p>
      <Link className="btn btn-primary" to="/">Go home</Link>
    </div>
  );
}
