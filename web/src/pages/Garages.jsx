import { useEffect, useMemo, useState } from 'react';
import api from '../api.js';
import { invalidateCache } from '../cache.js';
import { useCached } from '../useCached.js';
import { downloadCsv, fmtDate, fmtMoney } from '../utils.js';
import { Badge, DaysLeft, Empty, ErrorBar, Presence, Spinner } from '../components/ui.jsx';

const SORTS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  ending: (a, b) => {
    const ea = a.planEndsAt ? new Date(a.planEndsAt).getTime() : Infinity;
    const eb = b.planEndsAt ? new Date(b.planEndsAt).getTime() : Infinity;
    return ea - eb;
  },
  name: (a, b) => String(a.name).localeCompare(String(b.name)),
  dues: (a, b) => (b.stats?.duesOutstanding || 0) - (a.stats?.duesOutstanding || 0),
};

export default function Garages({ onOpenGarage, active }) {
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), q ? 350 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const { data, loading, error: loadError, refresh } = useCached(
    `garages:${status}:${debouncedQ}`,
    async () => (await api.garages({ q: debouncedQ, status })).garages || []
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

  const sorted = useMemo(() => [...rows].sort(SORTS[sort] || SORTS.newest), [rows, sort]);

  async function quickAction(g, action, extra = {}) {
    const label = { extend: `extend ${g.name} by ${extra.days} days?`, suspend: `STOP (suspend) ${g.name}?`, resume: `resume ${g.name}?` }[action];
    if (label && !window.confirm(`Are you sure you want to ${label}`)) return;
    setBusyId(g._id);
    setError('');
    try {
      await api.updatePlan(g._id, action, extra);
      invalidateCache('garages:');
      invalidateCache('overview');
      invalidateCache('renewals:');
      invalidateCache(`garage:${g._id}`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId('');
    }
  }

  function exportCsv() {
    downloadCsv('garagekhata-garages.csv', [
      ['Garage', 'Owner name', 'Owner email', 'Owner Clerk ID', 'Plan', 'Suspended', 'Days left', 'Plan ends', 'Created', 'Vehicles', 'Services', 'Sales', 'Expenses', 'Service income', 'Sales income', 'Dues'],
      ...sorted.map((g) => [
        g.name, g.owner?.name || '', g.owner?.email || '', g.ownerClerkId || '',
        g.suspended ? 'suspended' : g.plan, g.suspended ? 'yes' : 'no',
        g.daysLeft ?? '', g.planEndsAt || '', g.createdAt || '',
        g.stats?.counts?.vehicles ?? 0, g.stats?.counts?.services ?? 0,
        g.stats?.counts?.sales ?? 0, g.stats?.counts?.expenses ?? 0,
        g.stats?.serviceIncome ?? 0, g.stats?.salesIncome ?? 0, g.stats?.duesOutstanding ?? 0,
      ]),
    ]);
  }

  return (
    <div>
      <h1 className="page-title">Garages</h1>
      <p className="page-sub">Every garage account, its plan and data totals. Click a row to open full controls.</p>
      <ErrorBar message={error || loadError} />
      <div className="card">
        <div className="toolbar">
          <input type="search" placeholder="Search garage / owner / email…" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 230 }} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All plans</option>
            <option value="trial">Trial</option>
            <option value="active">Active (paid)</option>
            <option value="expired">Expired</option>
            <option value="suspended">Suspended</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Sort: newest first</option>
            <option value="oldest">Sort: oldest first</option>
            <option value="ending">Sort: ending soonest</option>
            <option value="name">Sort: name A–Z</option>
            <option value="dues">Sort: highest dues</option>
          </select>
          <button className="secondary" onClick={load} disabled={loading}>Refresh</button>
          <span className="spacer" />
          <span className="chip">{sorted.length} garage(s)</span>
          <button className="secondary" onClick={exportCsv} disabled={!sorted.length}>Export CSV</button>
        </div>
        {loading && !rows.length ? <Spinner label="Loading garages…" /> : sorted.length === 0 ? (
          <Empty text="No garages match. New garages appear here automatically after their first sign-in." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Garage</th><th>Owner</th><th>Plan</th><th>Ends</th>
                  <th>Vehicles / Services</th><th>Dues</th><th>Quick actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((g) => (
                  <tr key={g._id} className="clickable" onClick={() => onOpenGarage(g._id)}>
                    <td><strong>{g.name}</strong><br /><span className="muted">Created {fmtDate(g.createdAt)}</span></td>
                    <td>{g.owner?.name || '—'}<br /><span className="muted">{g.owner?.email || g.ownerClerkId || '—'}</span><br /><Presence owner={g.owner} /></td>
                    <td><Badge garage={g} /><br /><DaysLeft garage={g} /></td>
                    <td>{fmtDate(g.planEndsAt)}</td>
                    <td>{g.stats?.counts?.vehicles ?? 0} / {g.stats?.counts?.services ?? 0}</td>
                    <td>{fmtMoney(g.stats?.duesOutstanding)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row">
                        <button className="small" disabled={busyId === g._id} onClick={() => quickAction(g, 'extend', { days: 30 })}>+30d</button>
                        {g.suspended ? (
                          <button className="small green" disabled={busyId === g._id} onClick={() => quickAction(g, 'resume')}>Resume</button>
                        ) : (
                          <button className="small danger" disabled={busyId === g._id} onClick={() => quickAction(g, 'suspend')}>Stop</button>
                        )}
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
