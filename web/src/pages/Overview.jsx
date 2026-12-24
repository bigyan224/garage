import { useEffect, useMemo, useState } from 'react';
import api from '../api.js';
import { fmtDate, fmtMoney, fmtNum } from '../utils.js';
import { Badge, DaysLeft, Empty, ErrorBar, Spinner, StatCard } from '../components/ui.jsx';

export default function Overview({ onOpenGarage }) {
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [ov, tr] = await Promise.all([api.overview(), api.daily(14)]);
      setData(ov);
      setTrend(tr.trend || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const maxBar = useMemo(
    () => Math.max(1, ...trend.map((d) => Math.max(d.income, d.expenses))),
    [trend]
  );

  if (loading && !data) return <Spinner label="Loading overview…" />;
  if (!data) return <ErrorBar message={error || 'Could not load overview.'} />;

  const t = data.totals || {};
  return (
    <div>
      <h1 className="page-title">Overview</h1>
      <p className="page-sub">All garages on GarageKhata at a glance. Click any garage to open its full data and plan controls.</p>
      <ErrorBar message={error} />

      <div className="stats-grid">
        <StatCard label="Garages" value={fmtNum(data.garages)} sub={`${data.trial} trial · ${data.active} active`} />
        <StatCard label="Locked" value={fmtNum(data.locked)} sub={`${data.expired} expired · ${data.suspended} suspended`} tone={data.locked ? 'bad' : 'good'} />
        <StatCard label="Vehicles" value={fmtNum(t.vehicles)} sub={`${fmtNum(t.customers)} customers`} />
        <StatCard label="Services" value={fmtNum(t.services)} sub={`${fmtMoney(t.serviceIncome)} billed`} />
        <StatCard label="Quick sales" value={fmtNum(t.sales)} sub={`${fmtMoney(t.salesIncome)} billed`} />
        <StatCard label="Expenses" value={fmtNum(t.expenses)} sub={`${fmtMoney(t.expensesTotal)} total`} />
        <StatCard label="Dues outstanding" value={fmtMoney(t.duesOutstanding)} sub="across all garages" tone={t.duesOutstanding > 0 ? 'warn' : 'good'} />
      </div>

      <div className="card">
        <div className="row">
          <h3 style={{ margin: 0 }}>Last 14 days — income vs expenses</h3>
          <span className="spacer" />
          <span className="legend">
            <span><span className="sw" style={{ background: 'var(--blue)' }} />Income</span>
            <span><span className="sw" style={{ background: 'var(--red)' }} />Expenses</span>
          </span>
        </div>
        {trend.length === 0 ? <Empty text="No activity in the last 14 days." /> : (
          <div className="chart">
            {trend.map((d) => (
              <div className="chart-col" key={d.date} title={`${d.date}\nIncome: ${fmtMoney(d.income)}\nExpenses: ${fmtMoney(d.expenses)}`}>
                <div className="chart-bars">
                  <div className="chart-bar income" style={{ height: `${Math.max((d.income / maxBar) * 100, d.income ? 2 : 0)}%` }} />
                  <div className="chart-bar expenses" style={{ height: `${Math.max((d.expenses / maxBar) * 100, d.expenses ? 2 : 0)}%` }} />
                </div>
                <div className="chart-label">{d.date.slice(5)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h3>Expiring within 7 days</h3>
        {data.expiringSoon?.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Garage</th><th>Owner</th><th>Plan</th><th>Ends</th><th></th></tr></thead>
              <tbody>
                {data.expiringSoon.map((g) => (
                  <tr key={g._id} className="clickable" onClick={() => onOpenGarage(g._id)}>
                    <td><strong>{g.name}</strong></td>
                    <td>{g.owner?.email || g.owner?.name || g.ownerClerkId || '—'}</td>
                    <td><Badge garage={g} /> <DaysLeft garage={g} /></td>
                    <td>{fmtDate(g.planEndsAt)}</td>
                    <td><button className="small secondary">Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="Nothing expires in the next 7 days." />}
      </div>

      <div className="card">
        <h3>Newest garages</h3>
        {data.recentGarages?.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Garage</th><th>Owner</th><th>Plan</th><th>Created</th><th></th></tr></thead>
              <tbody>
                {data.recentGarages.map((g) => (
                  <tr key={g._id} className="clickable" onClick={() => onOpenGarage(g._id)}>
                    <td><strong>{g.name}</strong></td>
                    <td>{g.owner?.email || g.owner?.name || g.ownerClerkId || '—'}</td>
                    <td><Badge garage={g} /> <DaysLeft garage={g} /></td>
                    <td>{fmtDate(g.createdAt)}</td>
                    <td><button className="small secondary">Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No garages yet. New sign-ups appear here automatically." />}
      </div>
    </div>
  );
}
