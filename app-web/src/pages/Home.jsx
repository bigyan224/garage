import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatNPR, fmtDate } from '../format.js';
import { EmptyState, ErrorBanner, LoadingCenter, StatCards } from '../components/ui.jsx';

export default function Home({ onOpenVehicle, navigate }) {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [active, setActive] = useState([]);
  const [txns, setTxns] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [s, r, a, t] = await Promise.all([
        api.dashboard(),
        api.recentServices(10),
        api.activeServices(5),
        api.transactions(8),
      ]);
      setStats(s);
      setRecent(r || []);
      setActive(a || []);
      setTxns(t || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading && !stats) return <LoadingCenter label="Loading dashboard…" />;

  return (
    <div>
      <ErrorBanner message={error} />
      <StatCards stats={stats} />

      <div className="cards-2col">
        <div>
          <h2 className="section-title">Recent services</h2>
          {recent.length === 0 ? <EmptyState message="No services yet. Register a vehicle to add the first one." /> : recent.map((r) => (
            <button key={r._id} type="button" className="list-row" onClick={() => onOpenVehicle(r.vehicle?._id)}>
              <span className="row-main">
                <span className="row-title">{r.vehicle?.registrationNumber || 'Vehicle'}</span>
                <span className="row-sub"> · {fmtDate(r.serviceDate)}</span>
              </span>
              <span className="row-amt">{formatNPR(r.totalCost)}</span>
            </button>
          ))}
        </div>

        <div>
          <h2 className="section-title">In progress</h2>
          {active.length === 0 ? <EmptyState message="Nothing in progress right now." /> : active.map((r) => (
            <button key={r._id} type="button" className="list-row" onClick={() => onOpenVehicle(r.vehicle?._id)}>
              <span className="row-main">
                <span className="row-title">{r.vehicle?.registrationNumber || 'Vehicle'}</span>
                <span className="row-sub"> · {r.status || 'in-progress'}</span>
              </span>
              <span className="row-amt">{formatNPR(r.totalCost)}</span>
            </button>
          ))}

          <h2 className="section-title">Recent transactions</h2>
          {txns.length === 0 ? <EmptyState message="No sales or expenses yet today." /> : txns.map((t, i) => (
            <div key={t._id || i} className="list-row" style={{ cursor: 'default' }}>
              <span className="row-main">
                <span className="row-title">{t.title || t.itemName || t.type || 'Transaction'}</span>
                <span className="row-sub"> · {fmtDate(t.date || t.serviceDate)}</span>
              </span>
              <span className="row-amt">{formatNPR(t.totalCost ?? t.amount)}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
        <button type="button" className="btn-primary" style={{ width: 'auto', flex: 1, minWidth: 150 }} onClick={() => navigate('register')}>
          + Register vehicle
        </button>
        <button type="button" className="btn-secondary" style={{ flex: 1, minWidth: 150 }} onClick={() => navigate('vehicles')}>
          View vehicles
        </button>
      </div>
    </div>
  );
}
