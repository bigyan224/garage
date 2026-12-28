import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { vehicleTypeMeta, VEHICLE_TYPES } from '../vehicleTypes.js';
import { EmptyState, ErrorBanner, LoadingCenter } from '../components/ui.jsx';
import NepaliPlate from '../components/NepaliPlate.jsx';
import { IconConstruct } from '../components/Icons.jsx';

const FILTERS = [
  { value: 'all', label: 'All', glyph: '▦' },
  ...VEHICLE_TYPES.map((t) => ({ value: t.value, label: `${t.label}s`, glyph: t.iconGlyph, tint: t.tint, tintBorder: t.tintBorder })),
];

function DueChip({ vehicle }) {
  const due = vehicle.nextServiceDue;
  if (!due || typeof due.daysRemaining !== 'number') return null;
  const overdue = due.daysRemaining < 0;
  const soon = !overdue && due.daysRemaining <= 30;
  const label = overdue
    ? `${Math.abs(due.daysRemaining)}d overdue`
    : due.daysRemaining === 0
      ? 'Due today'
      : `Due in ${due.daysRemaining}d`;
  return (
    <span
      className="mini-chip"
      style={{
        background: overdue ? 'var(--error-bg)' : soon ? 'var(--warning-soft)' : 'var(--success-soft)',
        color: overdue ? 'var(--error)' : soon ? 'var(--warning)' : 'var(--success)',
        fontSize: 12,
        padding: '4px 10px',
      }}
    >
      {label}
    </span>
  );
}

export default function Vehicles({ onOpenVehicle, onRegister }) {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const list = await api.vehicles({ q: q.trim() || undefined, type: type === 'all' ? undefined : type });
      setRows(list || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, type]);

  const countLabel = useMemo(() => `${rows.length} ${rows.length === 1 ? 'vehicle' : 'vehicles'}`, [rows]);

  return (
    <div>
      <ErrorBanner message={error} />
      <div className="toolbar">
        <input
          className="input"
          type="search"
          placeholder="Plate, name or mobile number…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search vehicles"
        />
        <button type="button" className="btn-primary" style={{ width: 'auto', padding: '0 18px' }} onClick={() => onRegister(q)}>
          + Add
        </button>
      </div>

      <div className="filter-chips" role="radiogroup" aria-label="Vehicle type filter">
        {FILTERS.map((f) => {
          const selected = type === f.value;
          return (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={selected}
              className="filter-chip"
              style={selected && f.tint ? { background: f.tint, borderColor: f.tintBorder, color: 'var(--primary)' } : selected ? { background: 'var(--primary)', color: '#fff', borderColor: 'var(--primary)' } : undefined}
              onClick={() => setType(f.value)}
            >
              <span aria-hidden="true">{f.glyph}</span> {f.label}
            </button>
          );
        })}
      </div>

      <p className="muted" style={{ margin: '0 0 10px' }}>{countLabel}</p>

      {loading && !rows.length ? <LoadingCenter label="Loading vehicles…" /> : rows.length === 0 ? (
        <EmptyState message={q ? `No vehicle found for “${q}”.` : 'No vehicles in this category yet.'} />
      ) : (
        rows.map((v) => {
          const metaLabel = vehicleTypeMeta(v.type).label;
          const subtitle = [metaLabel, [v.make, v.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
          return (
            <button key={v._id} type="button" className="list-row" style={{ alignItems: 'flex-start' }} onClick={() => onOpenVehicle(v._id)}>
              <span className="row-main">
                <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <NepaliPlate text={v.registrationNumber} size="sm" />
                  <DueChip vehicle={v} />
                </span>
                {!!subtitle && <span className="row-sub" style={{ display: 'block', marginTop: 4 }}>{subtitle}</span>}
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 15 }}>{v.customer?.name || '—'}</span>
                  {!!v.customer?.phone && <span style={{ color: 'var(--text-muted)', fontSize: 15 }}>{v.customer.phone}</span>}
                </span>
                {!!v.lastServiceBS && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, color: 'var(--text-muted)', fontSize: 14 }}>
                    <IconConstruct width={14} height={14} />
                    Last service {v.lastServiceBS.bsString}
                    {typeof v.lastOdometerKm === 'number' ? ` · ${v.lastOdometerKm.toLocaleString('en-IN')} km` : ''}
                  </span>
                )}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
