import { useEffect, useMemo, useState } from 'react';
import api from '../api.js';
import { fetchCached, invalidateCache } from '../cache.js';
import { useCached } from '../useCached.js';
import { fmtDate, fmtMoney } from '../utils.js';
import { Empty, ErrorBar, Spinner } from '../components/ui.jsx';

const METHODS = ['Cash', 'eSewa', 'Khalti', 'Bank transfer', 'FonePay', 'Other'];

export default function Payments({ onOpenGarage, active }) {
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [form, setForm] = useState({ garageId: '', amount: '', days: 30, method: 'Cash', note: '', extendPlan: true });
  const [saving, setSaving] = useState(false);

  const { data, loading, error: loadError, refresh } = useCached('payments-page', async () => {
    const [p, garages] = await Promise.all([
      api.payments({ limit: 200 }),
      fetchCached('garages:all:', async () => (await api.garages({})).garages || []),
    ]);
    return { payments: p.payments || [], garages };
  });
  const payments = data?.payments || [];
  const garages = data?.garages || [];

  useEffect(() => {
    if (active) refresh().catch(() => {});
  }, [active, refresh]);

  useEffect(() => {
    if (garages.length) {
      setForm((f) => (f.garageId ? f : { ...f, garageId: garages[0]._id }));
    }
  }, [garages]);

  async function load() {
    try {
      await refresh(true);
    } catch (e) {
      setError(e.message);
    }
  }

  const totalCollected = useMemo(() => payments.reduce((s, p) => s + Number(p.amount || 0), 0), [payments]);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setOk('');
    try {
      await api.recordPayment({
        garageId: form.garageId,
        amount: Number(form.amount),
        days: Number(form.days),
        method: form.method,
        note: form.note,
        extendPlan: form.extendPlan,
      });
      setOk('Payment recorded' + (form.extendPlan ? ` and plan extended by ${form.days} days.` : '.'));
      setForm((f) => ({ ...f, amount: '', note: '' }));
      invalidateCache('payments-page');
      invalidateCache('payments:');
      invalidateCache('garages:');
      invalidateCache('overview');
      invalidateCache('renewals:');
      invalidateCache(`garage:${form.garageId}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete this ${fmtMoney(p.amount)} payment record for ${p.garage?.name || 'this garage'}?`)) return;
    setError('');
    try {
      await api.deletePayment(p._id);
      invalidateCache('payments-page');
      invalidateCache('payments:');
      invalidateCache('garages:');
      invalidateCache('overview');
      if (p.garage?._id) invalidateCache(`garage:${p.garage._id}`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Payments</h1>
      <p className="page-sub">Plan payment ledger. Recording a payment can extend the garage in the same step.</p>
      <ErrorBar message={error || loadError} />
      {ok && <div className="ok-bar">{ok}</div>}

      <form className="card" onSubmit={submit}>
        <h3>Record a payment</h3>
        <div className="form-grid">
          <label className="field">Garage
            <select required value={form.garageId} onChange={(e) => setForm({ ...form, garageId: e.target.value })}>
              <option value="" disabled>Choose a garage…</option>
              {garages.map((g) => <option key={g._id} value={g._id}>{g.name}{g.owner?.email ? ` — ${g.owner.email}` : ''}</option>)}
            </select>
          </label>
          <label className="field">Amount (Rs)<input type="number" min="1" step="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          <label className="field">Days to add<input type="number" min="1" step="1" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></label>
          <label className="field">Method
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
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
          <button type="submit" disabled={saving || !garages.length}>{saving ? 'Saving…' : 'Record payment'}</button>
        </div>
        {!garages.length && !loading && <p className="muted">No garages exist yet — payments appear here after the first sign-ups.</p>}
      </form>

      <div className="card">
        <div className="toolbar">
          <h3 style={{ margin: 0 }}>Ledger</h3>
          <span className="spacer" />
          <span className="chip">Collected (shown): {fmtMoney(totalCollected)}</span>
        </div>
        {loading && !payments.length ? <Spinner /> : payments.length === 0 ? (
          <Empty text="No payments recorded yet." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Garage</th><th>Amount</th><th>Days added</th><th>Method</th><th>Note</th><th></th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td>{fmtDate(p.paidAt)}</td>
                    <td>
                      {p.garage?._id ? (
                        <button className="ghost small" style={{ color: 'var(--blue)', fontWeight: 700 }} onClick={() => onOpenGarage(p.garage._id)}>{p.garage.name}</button>
                      ) : (p.garage?.name || '—')}
                    </td>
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
    </div>
  );
}
