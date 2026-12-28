import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatNPR, fmtDate } from '../format.js';
import { EmptyState, ErrorBanner, LoadingCenter } from '../components/ui.jsx';

export default function Dues() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setData(await api.dues());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading && !data) return <LoadingCenter label="Loading dues…" />;

  const items = data?.items || data?.dues || [];
  const total = data?.totalDue ?? items.reduce((s, r) => s + (Number(r.dueAmount) || 0), 0);

  return (
    <div>
      <ErrorBanner message={error} />
      <div className="stats-grid" style={{ gridTemplateColumns: '1fr' }}>
        <div className="stat-card">
          <div className="stat-value" style={total > 0 ? { color: 'var(--error)' } : { color: 'var(--success)' }}>{formatNPR(total)}</div>
          <div className="stat-label">Total outstanding</div>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState message="No pending dues. Everything is paid up 🎉" />
      ) : (
        items.map((d, i) => (
          <div key={d._id || `${d.kind}-${i}`} className="list-row" style={{ cursor: 'default' }}>
            <span className="row-main">
              <span className="row-title">{d.label || d.customerName || d.itemName || (d.vehicle?.registrationNumber) || 'Due'}</span>
              <span className="row-sub">
                {' '}· {d.kind || d.type || ''}
                {d.date ? ` · ${fmtDate(d.date)}` : ''}
                {d.customerName ? ` · ${d.customerName}` : ''}
                {d.customerPhone ? ` · ${d.customerPhone}` : ''}
              </span>
            </span>
            <span className="row-amt">{formatNPR(d.dueAmount ?? d.amount)}</span>
          </div>
        ))
      )}
    </div>
  );
}
