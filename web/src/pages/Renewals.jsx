import { useEffect, useState } from 'react';
import api from '../api.js';
import { invalidateCache } from '../cache.js';
import { useCached } from '../useCached.js';
import { fmtDate } from '../utils.js';
import { Badge, DaysLeft, Empty, ErrorBar, Spinner } from '../components/ui.jsx';

export default function Renewals({ onOpenGarage, active }) {
  const [within, setWithin] = useState(14);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const { data, loading, error: loadError, refresh } = useCached(
    `renewals:${within}`,
    async () => (await api.renewals(within)).garages || []
  );
  const rows = data || [];

  useEffect(() => {
    if (active) refresh().catch(() => {});
  }, [active, refresh]);

  async function load() {
    try {
      await refresh(true);
    } catch (e) {
      setError(e.message);
    }
  }

  async function extend(g) {
    if (!window.confirm(`Extend ${g.name} by 30 days?`)) return;
    setBusyId(g._id);
    setError('');
    try {
      await api.updatePlan(g._id, 'extend', { days: 30 });
      invalidateCache('renewals:');
      invalidateCache('garages:');
      invalidateCache('overview');
      invalidateCache(`garage:${g._id}`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div>
      <h1 className="page-title">Renewals due</h1>
      <p className="page-sub">Garages suspended, already expired, or ending within the window below — ring them before they lock.</p>
      <ErrorBar message={error || loadError} />
      <div className="card">
        <div className="toolbar">
          <span className="muted">Ending within</span>
          <select value={within} onChange={(e) => setWithin(Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
            <option value={3650}>Everything overdue</option>
          </select>
          <button className="secondary" onClick={() => load()} disabled={loading}>Refresh</button>
          <span className="spacer" />
          <span className="chip">{rows.length} garage(s)</span>
        </div>
        {loading && !rows.length ? <Spinner /> : rows.length === 0 ? (
          <Empty text="Nothing is due in this window." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Garage</th><th>Owner</th><th>Plan</th><th>Ends</th><th>Quick renew</th></tr></thead>
              <tbody>
                {rows.map((g) => (
                  <tr key={g._id} className="clickable" onClick={() => onOpenGarage(g._id)}>
                    <td><strong>{g.name}</strong></td>
                    <td>{g.owner?.name || '—'}<br /><span className="muted">{g.owner?.email || g.ownerClerkId || '—'}</span></td>
                    <td><Badge garage={g} /><br /><DaysLeft garage={g} /></td>
                    <td>{fmtDate(g.planEndsAt)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row">
                        <button className="small green" disabled={busyId === g._id} onClick={() => extend(g)}>+30d</button>
                        <button className="small secondary" onClick={() => onOpenGarage(g._id)}>Open</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
