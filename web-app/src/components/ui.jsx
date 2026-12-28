import { VEHICLE_TYPES, vehicleTypeMeta } from '../vehicleTypes.js';
import { formatNPR } from '../format.js';

export function vehicleTypeLabel(type) {
  return vehicleTypeMeta(type).label;
}

export function VehicleTypeSwitch({ value, onChange }) {
  return (
    <div className="type-switch" role="radiogroup" aria-label="Vehicle type">
      {VEHICLE_TYPES.map((t) => {
        const selected = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(t.value)}
            className={`type-btn${selected ? ' selected' : ''}`}
            style={selected ? { background: t.tint, borderColor: t.tintBorder } : undefined}
          >
            <span className="type-icon" aria-hidden="true">{t.iconGlyph}</span>
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PaymentModeSwitch({ value, onChange }) {
  const opts = [
    { value: 'paid', label: 'Paid', icon: '✓', cls: 'paid' },
    { value: 'credit', label: 'Credit', icon: '◷', cls: 'credit' },
  ];
  return (
    <div className="pay-switch" role="radiogroup" aria-label="Payment">
      {opts.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={`pay-btn${selected ? ` selected-${o.cls}` : ''}`}
          >
            <span aria-hidden="true">{o.icon}</span> {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function TextInput(props) {
  return <input className="input" {...props} />;
}

export function PrimaryButton({ children, ...props }) {
  return (
    <button type="button" className="btn-primary" {...props}>
      {children}
    </button>
  );
}

export function SecondaryButton({ children, ...props }) {
  return (
    <button type="button" className="btn-secondary" {...props}>
      {children}
    </button>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return <div className="alert alert-error" role="alert">{message}</div>;
}

export function LoadingCenter({ label = 'Loading…' }) {
  return <div className="loading-center">{label}</div>;
}

export function EmptyState({ message }) {
  return <div className="empty-state">{message}</div>;
}

export function SectionTitle({ children }) {
  return <h2 className="section-title">{children}</h2>;
}

export function StatCards({ stats }) {
  if (!stats) return null;
  const items = [
    { label: 'Vehicles today', value: stats.vehiclesToday ?? '—' },
    { label: 'Services today', value: stats.servicesToday ?? '—' },
    { label: 'Sales today', value: stats.salesToday != null ? formatNPR(stats.salesToday) : '—' },
    { label: 'Dues pending', value: stats.duesPending != null ? formatNPR(stats.duesPending) : '—' },
  ];
  return (
    <div className="stats-grid">
      {items.map((s) => (
        <div className="stat-card" key={s.label}>
          <div className="stat-value">{s.value}</div>
          <div className="stat-label">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Chip({ children, color }) {
  return (
    <span className="chip" style={color ? { background: color, color: 'var(--text)' } : undefined}>
      {children}
    </span>
  );
}
