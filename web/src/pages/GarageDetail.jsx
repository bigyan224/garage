import { useEffect, useState } from 'react';
import api from '../api.js';
import { invalidateCache } from '../cache.js';
import { useCached } from '../useCached.js';
import { fmtDate, fmtDateTime, fmtMoney } from '../utils.js';
import { Badge, DaysLeft, Empty, ErrorBar, Presence, Spinner, StatCard } from '../components/ui.jsx';

const PAYMENT_METHODS = ['Cash', 'eSewa', 'Khalti', 'Bank transfer', 'FonePay', 'Other'];

const RECORD_COLUMNS = {
  vehicles: {
    searchPlaceholder: 'Search plate…',
    heads: ['Plate', 'Type', 'Make / model', 'Customer', 'Added'],
    row: (v) => [v.registrationNumber, v.type, [v.make, v.model, v.color].filter(Boolean).join(' · ') || '—', v.customer?.name ? `${v.customer.name} (${v.customer.phone || ''})` : '—', fmtDate(v.createdAt)],
  },
  services: {
    searchPlaceholder: 'Filter by status: completed / in-progress',
    heads: ['Date', 'Vehicle', 'Total', 'Paid', 'Due', 'Status'],
    row: (s) => [fmtDate(s.serviceDate), s.vehicle?.registrationNumber || '—', fmtMoney(s.totalCost), fmtMoney(s.amountPaid), fmtMoney(s.dueAmount), s.status || ''],
  },
  sales: {
    searchPlaceholder: 'Search item / customer…',
    heads: ['Date', 'Item', 'Qty × rate', 'Total', 'Due', 'Customer'],
    row: (s) => [fmtDate(s.date), s.itemName, `${s.quantity} × ${fmtMoney(s.unitPrice)}`, fmtMoney(s.totalCost), fmtMoney(s.dueAmount), s.customerName || s.customerPhone || '—'],
  },
  expenses: {
    searchPlaceholder: 'Search title / category…',
    heads: ['Date', 'Title', 'Category', 'Amount'],
    row: (e) => [fmtDate(e.date), e.title, e.category || '—', fmtMoney(e.amount)],
  },
  customers: {
    searchPlaceholder: 'Search name / phone…',
    heads: ['Name', 'Phone', 'Address', 'Added'],
    row: (c) => [c.name, c.phone, c.address || '—', fmtDate(c.createdAt)],
  },
};

function RecordsTable({ garageId, type }) {
  const cfg = RECORD_COLUMNS[type];
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const { data, loading, error: loadError, refresh } = useCached(
    `records:${garageId}:${type}:${debouncedQ}:${page}`,
    () => api.records(garageId, type, { q: debouncedQ, page, limit: 20 })
  );
  const items = data?.items || [];
  const total = data?.total || 0;
  const pages = data?.pages || 1;

  async function load() {
    try {
      await refresh(true);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <ErrorBar message={error || loadError} />
      <div className="toolbar">
        <input type="search" placeholder={cfg.searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 220 }} />
        <span className="chip">{total} record(s)</span>
        <span className="spacer" />
        <button className="secondary small" onClick={() => load()} disabled={loading}>Refresh</button>
      </div>
      {loading && !items.length ? <Spinner /> : items.length === 0 ? <Empty text="No records found." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr>{cfg.heads.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it._id || i}>{cfg.row(it).map((cell, j) => <td key={j}>{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="pager">
        <button className="secondary small" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>← Prev</button>
        <span>Page {page} of {pages}</span>
        <button className="secondary small" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Next →</button>
      </div>
    </div>
  );
}

function PaymentsTab({ garageId, garageName, onPlanChanged }) {
  const [error, setError] = useState('');
  const [form, setForm] = useState({ amount: '', days: 30, method: 'Cash', note: '', extendPlan: true });
  const [saving, setSaving] = useState(false);

  const { data, loading, error: loadError, refresh } = useCached(
    `payments:${garageId}`,
    async () => (await api.payments({ garageId, limit: 100 })).payments || []
  );
  const payments = data || [];

  async function load() {
    try {
      await refresh(true);
    } catch (e) {
      setError(e.message);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.recordPayment({
        garageId,
        amount: Number(form.amount),
        days: Number(form.days),
        method: form.method,
        note: form.note,
        extendPlan: form.extendPlan,
      });
      setForm({ amount: '', days: 30, method: 'Cash', note: '', extendPlan: true });
      invalidateCache(`payments:${garageId}`);
      invalidateCache('payments-page');
      invalidateCache('garages:');
      invalidateCache('overview');
      invalidateCache('renewals:');
      invalidateCache(`garage:${garageId}`);
      await load();
      onPlanChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete this ${fmtMoney(p.amount)} payment record? (This does not undo plan days already added.)`)) return;
    try {
      await api.deletePayment(p._id);
      invalidateCache(`payments:${garageId}`);
      invalidateCache('payments-page');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <ErrorBar message={error || loadError} />
      <form onSubmit={submit} className="card" style={{ marginBottom: 12 }}>
        <h3>Record a payment for {garageName}</h3>
        <div className="form-grid">
          <label className="field">Amount (Rs)<input type="number" min="1" step="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          <label className="field">Days to add<input type="number" min="1" step="1" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></label>
          <label className="field">Method
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="field">Note<input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional" /></label>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label className="check-inline">
            <input type="checkbox" checked={form.extendPlan} onChange={(e) => setForm({ ...form, extendPlan: e.target.checked })} />
            Extend plan by these days too
          </label>
          <span className="spacer" />
          <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Record payment'}</button>
        </div>
      </form>
      {loading && !payments.length ? <Spinner /> : payments.length === 0 ? <Empty text="No payments recorded for this garage yet." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Amount</th><th>Days added</th><th>Method</th><th>Note</th><th></th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id}>
                  <td>{fmtDate(p.paidAt)}</td>
                  <td><strong>{fmtMoney(p.amount)}</strong></td>
                  <td>{p.daysApplied ? `+${p.daysApplied}d` : '—'}</td>
                  <td>{p.method}</td>
                  <td>{p.note || '—'}</td>
                  <td><button className="small danger" onClick={() => remove(p)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function GarageDetail({ id, onBack, onDeleted }) {
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('recent');
  const [customDays, setCustomDays] = useState(30);
  const [endDate, setEndDate] = useState('');
  const [info, setInfo] = useState({ name: '', phone: '', address: '' });
  const [infoDirty, setInfoDirty] = useState(false);
  const [confirmName, setConfirmName] = useState('');

  const { data: detail, loading, error: loadError, refresh } = useCached(
    `garage:${id}`,
    () => api.garage(id)
  );

  // Sync the info form from fresh data, but never clobber typing that
  // is in progress (background revalidation must not reset the form).
  useEffect(() => {
    if (detail?.garage && !infoDirty) {
      setInfo({
        name: detail.garage.name || '',
        phone: detail.garage.phone || '',
        address: detail.garage.address || '',
      });
    }
  }, [detail, infoDirty]);

  async function load() {
    setInfoDirty(false);
    try {
      await refresh(true);
    } catch (e) {
      setError(e.message);
    }
  }

  async function runPlan(action, extra = {}, confirmLabel) {
    if (confirmLabel && !window.confirm(confirmLabel)) return;
    setBusy(true);
    setError('');
    setOk('');
    try {
      await api.updatePlan(id, action, extra);
      setOk('Plan updated.');
      invalidateCache('garages:');
      invalidateCache('overview');
      invalidateCache('renewals:');
      invalidateCache(`garage:${id}`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveInfo(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setOk('');
    try {
      await api.updateGarage(id, info);
      setOk('Garage info saved.');
      invalidateCache(`garage:${id}`);
      invalidateCache('garages:');
      invalidateCache('overview');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteGarage() {
    setBusy(true);
    setError('');
    try {
      await api.deleteGarage(id);
      invalidateCache('garages:');
      invalidateCache('overview');
      invalidateCache('renewals:');
      invalidateCache('payments-page');
      invalidateCache('payments:');
      invalidateCache(`records:${id}:`);
      invalidateCache(`garage:${id}`);
      onDeleted?.();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  if (!detail) {
    return (
      <div>
        <button className="secondary" onClick={onBack}>← Back to garages</button>
        <ErrorBar message={error || loadError} />
        {!error && !loadError && <Spinner label="Loading garage…" />}
      </div>
    );
  }

  const g = detail.garage;
  const s = g.stats;
  const owner = g.owner;
  const deviceOsLabel = !owner?.devicePlatform
    ? ''
    : owner.devicePlatform === 'android'
      ? `Android${owner.deviceOsVersion ? ` API ${owner.deviceOsVersion}` : ''}`
      : `${owner.devicePlatform} ${owner.deviceOsVersion || ''}`.trim();
  const tabs = [
    ['recent', 'Recent activity'],
    ['vehicles', 'Vehicles'],
    ['services', 'Services'],
    ['sales', 'Quick sales'],
    ['expenses', 'Expenses'],
    ['customers', 'Customers'],
    ['payments', 'Payments'],
  ];

  return (
    <div>
      <button className="secondary" onClick={onBack}>← Back to garages</button>
      <h1 className="page-title" style={{ marginTop: 12 }}>{g.name}</h1>
      <p className="page-sub">
        <Badge garage={g} /> <DaysLeft garage={g} /> · Owner: {g.owner?.name || '—'} ({g.owner?.email || g.ownerClerkId || '—'})
        {' '}· Created {fmtDate(g.createdAt)} · Plan ends {fmtDate(g.planEndsAt)}
      </p>
      <ErrorBar message={error || loadError} />
      {ok && <div className="ok-bar">{ok}</div>}

      <div className="stats-grid">
        <StatCard label="Customers" value={s.counts.customers} />
        <StatCard label="Vehicles" value={s.counts.vehicles} />
        <StatCard label="Services" value={s.counts.services} sub={`${fmtMoney(s.serviceIncome)} billed`} />
        <StatCard label="Quick sales" value={s.counts.sales} sub={`${fmtMoney(s.salesIncome)} billed`} />
        <StatCard label="Expenses" value={s.counts.expenses} sub={`${fmtMoney(s.expensesTotal)} total`} />
        <StatCard label="Dues outstanding" value={fmtMoney(s.duesOutstanding)} tone={s.duesOutstanding > 0 ? 'warn' : 'good'} />
      </div>

      <div className="card">
        <h3>Plan controls</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Trial ends {fmtDate(g.trialEndsAt)} · Paid ends {fmtDate(g.subscriptionEndsAt)}
          {g.suspended ? ' · currently SUSPENDED (app locked)' : ''}
          {g.onGrace ? ` · running on grace time (${g.graceDaysUsed} used, ${g.graceRemaining} left)` : ''}
          {!g.suspended && g.graceDaysUsed > 0 && !g.onGrace ? ` · grace used: ${g.graceDaysUsed}/3` : ''}
        </p>
        <div className="toolbar">
          <button disabled={busy} onClick={() => runPlan('extend', { days: 15 })}>+15 days</button>
          <button disabled={busy} onClick={() => runPlan('extend', { days: 30 })}>+30 days</button>
          <button disabled={busy} onClick={() => runPlan('extend', { days: 365 })}>+1 year</button>
          <button className="secondary" disabled={busy} onClick={() => runPlan('trial', { days: 15 }, `Reset ${g.name} to a fresh 15-day trial? Any paid time is cleared.`)}>Fresh trial 15d</button>
          <button className="secondary" disabled={busy} onClick={() => runPlan('end-trial', {}, `End ${g.name}'s trial right now? The app locks immediately (unless paid time is live).`)}>End trial now</button>
          <button className="secondary" disabled={busy} onClick={() => runPlan('lifetime', {}, `Give ${g.name} LIFETIME access?`)}>Lifetime</button>
          {g.suspended ? (
            <button className="green" disabled={busy} onClick={() => runPlan('resume', {}, `Resume ${g.name}?`)}>Resume access</button>
          ) : (
            <button className="danger" disabled={busy} onClick={() => runPlan('suspend', {}, `STOP ${g.name} now? The app locks immediately on the owner's phone.`)}>Stop (suspend)</button>
          )}
        </div>
        <div className="toolbar">
          <input type="number" min="1" value={customDays} onChange={(e) => setCustomDays(e.target.value)} style={{ width: 110 }} aria-label="Custom days" />
          <button className="secondary" disabled={busy} onClick={() => runPlan('extend', { days: Number(customDays) })}>Extend by custom days</button>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="Custom end date" />
          <button className="secondary" disabled={busy || !endDate} onClick={() => runPlan('set-end', { endsAt: new Date(endDate).toISOString() }, `Set ${g.name}'s plan to end on ${endDate}?`)}>Set end date</button>
        </div>
      </div>

      <div className="card">
        <h3>Garage info</h3>
        <form onSubmit={saveInfo}>
          <div className="form-grid">
            <label className="field">Garage name<input value={info.name} onChange={(e) => { setInfoDirty(true); setInfo({ ...info, name: e.target.value }); }} required /></label>
            <label className="field">Phone<input value={info.phone} onChange={(e) => { setInfoDirty(true); setInfo({ ...info, phone: e.target.value }); }} /></label>
            <label className="field">Address<input value={info.address} onChange={(e) => { setInfoDirty(true); setInfo({ ...info, address: e.target.value }); }} /></label>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <span className="spacer" />
            <button type="submit" disabled={busy}>Save info</button>
          </div>
        </form>
        <p className="muted">Garage ID: <code>{g._id}</code> · Owner Clerk ID: <code>{g.ownerClerkId || '—'}</code></p>
      </div>

      <div className="card">
        <div className="row">
          <h3 style={{ margin: 0 }}>Phone &amp; activity</h3>
          <span className="spacer" />
          <button className="secondary small" onClick={load}>Refresh</button>
        </div>
        {owner && (owner.lastSeenAt || owner.lastLoginAt) ? (
          <div className="form-grid" style={{ marginTop: 12 }}>
            <div>
              <div className="muted">Status</div>
              <Presence owner={owner} />
            </div>
            <div>
              <div className="muted">Phone (device)</div>
              <div>{owner.deviceName || '—'}{deviceOsLabel ? <span className="muted"> · {deviceOsLabel}</span> : null}</div>
            </div>
            <div>
              <div className="muted">App version</div>
              <div>{owner.appVersion || '—'}</div>
            </div>
            <div>
              <div className="muted">Last login</div>
              <div>{fmtDateTime(owner.lastLoginAt)}</div>
            </div>
            <div>
              <div className="muted">Last seen</div>
              <div>{fmtDateTime(owner.lastSeenAt)}{owner.isOnline ? <span className="muted"> (online now)</span> : null}</div>
            </div>
          </div>
        ) : (
          <p className="muted">
            No device activity recorded yet. It appears here after the owner opens the app
            on their phone (signs in / brings it to the foreground).
          </p>
        )}
        <p className="muted" style={{ marginBottom: 0 }}>
          “Online now” means the app pinged this server from the owner&apos;s phone within the last 2 minutes while foregrounded.
        </p>
      </div>

      <div className="card">
        <div className="tabs">
          {tabs.map(([key, label]) => (
            <button key={key} className={`tab-btn ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
        {tab === 'payments' ? (
          <PaymentsTab garageId={id} garageName={g.name} onPlanChanged={load} />
        ) : tab === 'recent' ? (
          <div>
            <h3>Recent vehicles</h3>
            {detail.recentVehicles?.length ? (
              <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
                {detail.recentVehicles.map((v) => <li key={v._id}><strong>{v.registrationNumber}</strong> <span className="muted">{[v.type, v.make, v.model, v.customer?.name].filter(Boolean).join(' · ')}</span></li>)}
              </ul>
            ) : <Empty text="No vehicles yet." />}
            <h3>Recent services</h3>
            {detail.recentServices?.length ? (
              <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
                {detail.recentServices.map((r) => <li key={r._id}><strong>{fmtMoney(r.totalCost)}</strong>{r.dueAmount ? ` (due ${fmtMoney(r.dueAmount)})` : ''} <span className="muted">{r.vehicle?.registrationNumber || ''} · {fmtDate(r.serviceDate)} · {r.status || ''}</span></li>)}
              </ul>
            ) : <Empty text="No services yet." />}
            <h3>Recent sales</h3>
            {detail.recentSales?.length ? (
              <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
                {detail.recentSales.map((r) => <li key={r._id}><strong>{r.itemName}</strong> <span className="muted">{fmtMoney(r.totalCost)} · {fmtDate(r.date)}{r.customerName ? ' · ' + r.customerName : ''}</span></li>)}
              </ul>
            ) : <Empty text="No sales yet." />}
            <h3>Recent expenses</h3>
            {detail.recentExpenses?.length ? (
              <ul style={{ margin: '6px 0', paddingLeft: 18 }}>
                {detail.recentExpenses.map((r) => <li key={r._id}><strong>{r.title}</strong> <span className="muted">{fmtMoney(r.amount)} · {fmtDate(r.date)} · {r.category || ''}</span></li>)}
              </ul>
            ) : <Empty text="No expenses yet." />}
          </div>
        ) : (
          <RecordsTable garageId={id} type={tab} />
        )}
      </div>

      <div className="card danger-zone">
        <h3>Danger zone</h3>
        <p className="muted" style={{ marginTop: 0 }}>Delete this garage and ALL its data (vehicles, services, sales, expenses, customers, payments, owner login mapping). This cannot be undone.</p>
        <div className="toolbar">
          <input placeholder={`Type garage name: ${g.name}`} value={confirmName} onChange={(e) => setConfirmName(e.target.value)} style={{ minWidth: 240 }} />
          <button className="danger" disabled={busy || confirmName.trim() !== g.name} onClick={deleteGarage}>Delete garage forever</button>
        </div>
      </div>
    </div>
  );
}
