import { fmtDateTime, planBadge } from '../utils.js';

export function Badge({ garage }) {
  const b = planBadge(garage);
  if (!b) return null;
  return <span className={`badge ${b.cls}`}>{b.label}</span>;
}

export function StatCard({ label, value, sub, tone }) {
  return (
    <div className={`stat-card ${tone || ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub ? <div className="stat-sub">{sub}</div> : null}
    </div>
  );
}

export function ErrorBar({ message }) {
  if (!message) return null;
  return <div className="error-bar">{message}</div>;
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="spinner">{label}</div>;
}

export function Empty({ text = 'Nothing here yet.' }) {
  return <p className="muted pad">{text}</p>;
}

// Compact phone-presence line: green dot + "Online now" while the app
// is foregrounded on the owner's phone, otherwise last-seen date/time.
export function Presence({ owner }) {
  if (!owner || (!owner.lastSeenAt && !owner.lastLoginAt)) {
    return <span className="muted">— never seen</span>;
  }
  if (owner.isOnline) {
    return (
      <span>
        <span className="presence-dot online" aria-hidden="true" />
        <strong style={{ color: 'var(--green)' }}>Online now</strong>
      </span>
    );
  }
  return (
    <span className="muted">
      <span className="presence-dot" aria-hidden="true" />
      Last seen {fmtDateTime(owner.lastSeenAt)}
    </span>
  );
}

export function DaysLeft({ garage }) {
  if (!garage || garage.daysLeft === null || garage.daysLeft === undefined) return <span className="muted">—</span>;
  const d = garage.daysLeft;
  if (garage.suspended) return <span className="bad-text">stopped</span>;
  if (d < 0) return <span className="bad-text">ended {Math.abs(d)}d ago</span>;
  if (d === 0) return <span className="warn-text">ends today</span>;
  return <span className={d <= 3 ? 'warn-text' : 'muted'}>{d}d left</span>;
}
