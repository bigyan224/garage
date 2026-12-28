import { useState } from 'react';
import { useCached } from '../useCached.js';
import { invalidateCache } from '../cache.js';
import { api } from '../api.js';
import { formatNPR, fmtDate } from '../format.js';
import { vehicleTypeMeta } from '../vehicleTypes.js';
import { EmptyState, ErrorBanner, LoadingCenter, PaymentModeSwitch, PrimaryButton, SecondaryButton, Field, TextInput } from '../components/ui.jsx';
import NepaliPlate from '../components/NepaliPlate.jsx';

const PART_PRESETS = ['Engine oil', 'Brake pad set', 'Air filter', 'Spark plug', 'Chain lube', 'Tube', 'Mirror', 'Clutch cable', 'Headlight bulb'];
const SALE_PRESETS = ['Bike wash', 'Engine oil', 'Helmet', 'Tube', 'Mirror'];

function ServiceForm({ vehicleId, record, onDone, onCancel }) {
  const isEdit = Boolean(record);
  const [selectedParts, setSelectedParts] = useState(record ? (record.partsUsed || []).map((p) => p.name).filter(Boolean) : []);
  const [partName, setPartName] = useState('');
  const [totalAmount, setTotalAmount] = useState(record ? String(record.totalAmount ?? record.totalCost ?? '') : '');
  const [mode, setMode] = useState(
    record && Number(record.amountPaid) > 0 && Number(record.amountPaid) >= Number(record.totalAmount ?? record.totalCost) ? 'paid' : 'credit'
  );
  const [amountPaid, setAmountPaid] = useState(
    record && Number(record.amountPaid) > 0 && Number(record.amountPaid) < Number(record.totalAmount ?? record.totalCost) ? String(record.amountPaid) : ''
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function toggle(name) {
    setSelectedParts((prev) => (prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]));
  }
  function addCustom() {
    const n = partName.trim();
    if (!n) return;
    if (!selectedParts.includes(n)) setSelectedParts((p) => [...p, n]);
    setPartName('');
  }

  async function submit() {
    setError('');
    const total = Number(totalAmount) || 0;
    if (!(total > 0)) return setError('Enter the total amount.');
    if (mode === 'credit' && amountPaid.trim() && Number(amountPaid) > total) {
      return setError('Amount received cannot be more than the total amount.');
    }
    setBusy(true);
    try {
      const payload = {
        partsUsed: selectedParts.map((name) => ({ name, quantity: 1, unitPrice: 0 })),
        totalAmount: total,
        status: mode === 'paid' ? 'completed' : 'in-progress',
        amountPaid: mode === 'paid' ? total : Number(amountPaid) || 0,
      };
      if (isEdit) await api.updateService(vehicleId, record._id, payload);
      else await api.createService(vehicleId, payload);
      invalidateCache('vehicles:');
      invalidateCache('home');
      invalidateCache('dues');
      invalidateCache('reports:');
      invalidateCache(`vehicle:${vehicleId}`);
      onDone();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <ErrorBanner message={error} />
      <h3>{isEdit ? 'Edit service' : 'Add service'}</h3>
      <p className="muted" style={{ marginTop: 0 }}>Quick-add a part</p>
      <div className="preset-wrap">
        {PART_PRESETS.map((name) => (
          <button key={name} type="button" className={`preset-chip${selectedParts.includes(name) ? ' selected' : ''}`} onClick={() => toggle(name)}>
            {selectedParts.includes(name) ? '✓ ' : '+ '}{name}
          </button>
        ))}
      </div>
      <Field label="Add another part name">
        <TextInput value={partName} onChange={(e) => setPartName(e.target.value)} placeholder="e.g. New chain set, battery" />
      </Field>
      <button type="button" className="link-btn" onClick={addCustom}>Add this part</button>
      {selectedParts.length > 0 && (
        <div className="selected-wrap">
          {selectedParts.map((name) => (
            <button key={name} type="button" className="selected-chip" onClick={() => toggle(name)} aria-label={`Remove ${name}`}>
              {name} ×
            </button>
          ))}
        </div>
      )}
      <Field label="Total amount (Rs)" hint="One total for parts + work done.">
        <TextInput inputMode="decimal" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="0" />
      </Field>
      <Field label="Payment">
        <PaymentModeSwitch value={mode} onChange={setMode} />
      </Field>
      {mode === 'credit' && (
        <Field label="Amount received now (Rs)" hint="Optional — leave 0 if nothing received yet.">
          <TextInput inputMode="decimal" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="0" />
        </Field>
      )}
      <div style={{ display: 'flex', gap: 10 }}>
        <SecondaryButton onClick={onCancel} disabled={busy}>Cancel</SecondaryButton>
        <PrimaryButton onClick={submit} disabled={busy}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Save service'}</PrimaryButton>
      </div>
    </div>
  );
}

function QuickSaleForm({ onDone, onCancel }) {
  const [itemName, setItemName] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('paid');
  const [amountPaid, setAmountPaid] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    const total = Number(amount) || 0;
    if (!(total > 0)) return setError('Enter the sale amount.');
    if (mode === 'credit' && amountPaid.trim() && Number(amountPaid) > total) {
      return setError('Amount received cannot be more than the sale amount.');
    }
    setBusy(true);
    try {
      await api.createSale({
        itemName: itemName.trim(),
        quantity: 1,
        unitPrice: total,
        amountPaid: mode === 'paid' ? undefined : amountPaid.trim() ? Number(amountPaid) : 0,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
      });
      invalidateCache('home');
      invalidateCache('dues');
      invalidateCache('reports:');
      onDone();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <ErrorBanner message={error} />
      <h3>Quick Sale</h3>
      <div className="preset-wrap">
        {SALE_PRESETS.map((name) => (
          <button
            key={name}
            type="button"
            className={`preset-chip${itemName === name ? ' selected' : ''}`}
            onClick={() => setItemName(itemName === name ? '' : name)}
          >
            {itemName === name ? '✓ ' : '+ '}{name}
          </button>
        ))}
      </div>
      <Field label="Item (optional)">
        <TextInput value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Or type your own item name" />
      </Field>
      <Field label="Amount (Rs)">
        <TextInput inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
      </Field>
      <Field label="Payment">
        <PaymentModeSwitch value={mode} onChange={setMode} />
      </Field>
      {mode === 'credit' && (
        <Field label="Amount received now (Rs)">
          <TextInput inputMode="decimal" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="0" />
        </Field>
      )}
      <Field label="Customer name (optional)">
        <TextInput value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
      </Field>
      <Field label="Customer mobile (optional)">
        <TextInput inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="98XXXXXXXX" />
      </Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <SecondaryButton onClick={onCancel} disabled={busy}>Cancel</SecondaryButton>
        <PrimaryButton onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save sale'}</PrimaryButton>
      </div>
    </div>
  );
}

function ExpenseForm({ onDone, onCancel }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Other');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    if (!title.trim()) return setError('Title is required.');
    if (!(Number(amount) > 0)) return setError('Enter a valid amount.');
    setBusy(true);
    try {
      await api.createExpense({ title: title.trim(), amount: Number(amount), category });
      invalidateCache('home');
      invalidateCache('reports:');
      onDone();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <ErrorBanner message={error} />
      <h3>Add expense</h3>
      <Field label="Title">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Tea, rent, spare parts" />
      </Field>
      <Field label="Amount (Rs)">
        <TextInput inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
      </Field>
      <Field label="Category">
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          {['Other', 'Tea & snacks', 'Rent', 'Spare parts', 'Tools', 'Fuel', 'Salary', 'Utilities'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <SecondaryButton onClick={onCancel} disabled={busy}>Cancel</SecondaryButton>
        <PrimaryButton onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save expense'}</PrimaryButton>
      </div>
    </div>
  );
}

export default function VehicleDetail({ vehicleId, onBack }) {
  const [error, setError] = useState('');
  const [panel, setPanel] = useState(null); // 'addService' | 'quickSale' | 'expense' | record-doc
  const { data, loading } = useCached(`vehicle:${vehicleId}`, async () => {
    const [v, s] = await Promise.all([api.vehicle(vehicleId), api.services(vehicleId)]);
    return { vehicle: v, services: s || [] };
  });
  const vehicle = data?.vehicle || null;
  const services = data?.services || [];

  async function load() {
    invalidateCache(`vehicle:${vehicleId}`);
    invalidateCache('vehicles:');
    invalidateCache('home');
    invalidateCache('dues');
    invalidateCache('reports:');
  }

  if (loading && !vehicle) return <LoadingCenter label="Loading vehicle…" />;
  if (!vehicle) {
    return (
      <div>
        <button type="button" className="link-btn" onClick={onBack}>‹ Vehicles</button>
        <ErrorBanner message={error || 'Vehicle not found.'} />
      </div>
    );
  }

  const meta = vehicleTypeMeta(vehicle.type);
  const editingRecord = panel && typeof panel === 'object' ? panel : null;

  async function recordPayment(rec, amountPaid) {
    await api.updateService(vehicleId, rec._id, { amountPaid });
    await load();
    invalidateCache('vehicles:');
    invalidateCache('home');
    invalidateCache('dues');
    invalidateCache('reports:');
  }

  return (
    <div>
      <button type="button" className="link-btn" onClick={onBack}>‹ Vehicles</button>
      <div style={{ margin: '6px 0 2px' }}>
        <NepaliPlate text={vehicle.registrationNumber} size="lg" />
      </div>
      <p className="muted" style={{ marginTop: 0 }}>
        {meta.iconGlyph} {meta.label}
        {vehicle.make ? ` · ${vehicle.make}` : ''}
        {vehicle.model ? ` ${vehicle.model}` : ''}
        {vehicle.color ? ` · ${vehicle.color}` : ''}
        {vehicle.customer?.name ? ` · ${vehicle.customer.name}` : ''}
        {vehicle.customer?.phone ? ` · ${vehicle.customer.phone}` : ''}
      </p>
      <ErrorBanner message={error} />

      <div className="toolbar">
        <button type="button" className="btn-primary" style={{ width: 'auto', padding: '0 18px' }} onClick={() => setPanel('addService')}>
          + Add service
        </button>
        <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '0 18px' }} onClick={() => setPanel('quickSale')}>
          Quick sale
        </button>
        <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '0 18px' }} onClick={() => setPanel('expense')}>
          Expense
        </button>
      </div>

      {panel === 'addService' && (
        <div className="card">
          <ServiceForm vehicleId={vehicleId} onDone={() => { setPanel(null); load(); }} onCancel={() => setPanel(null)} />
        </div>
      )}
      {editingRecord && (
        <div className="card">
          <ServiceForm vehicleId={vehicleId} record={editingRecord} onDone={() => { setPanel(null); load(); }} onCancel={() => setPanel(null)} />
        </div>
      )}
      {panel === 'quickSale' && (
        <div className="card">
          <QuickSaleForm onDone={() => setPanel(null)} onCancel={() => setPanel(null)} />
        </div>
      )}
      {panel === 'expense' && (
        <div className="card">
          <ExpenseForm onDone={() => setPanel(null)} onCancel={() => setPanel(null)} />
        </div>
      )}

      <h3 className="section-title">Service history</h3>
      {services.length === 0 ? (
        <EmptyState message="No services yet for this vehicle." />
      ) : (
        services.map((r) => {
          const due = Math.max((Number(r.totalAmount ?? r.totalCost) || 0) - (Number(r.amountPaid) || 0), 0);
          return (
            <div key={r._id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <strong>{fmtDate(r.serviceDate)}</strong>
                <strong>{formatNPR(r.totalAmount ?? r.totalCost)}</strong>
              </div>
              {(r.partsUsed || []).length > 0 && (
                <p className="muted" style={{ margin: '6px 0 0' }}>
                  {(r.partsUsed || []).map((p) => p.name).join(' · ')}
                </p>
              )}
              <p className="muted" style={{ margin: '4px 0 0' }}>
                Paid: {formatNPR(r.amountPaid || 0)}
                {due > 0 ? <> · <span style={{ color: 'var(--error)', fontWeight: 800 }}>Due: {formatNPR(due)}</span></> : ' · Fully paid'}
                {' '}· {r.status === 'completed' ? 'Completed' : 'In progress'}
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {due > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ width: 'auto', padding: '0 14px' }}
                    onClick={async () => { try { await recordPayment(r, (Number(r.amountPaid) || 0) + due); } catch (e) { setError(e.message); } }}
                  >
                    Record full payment
                  </button>
                )}
                <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '0 14px' }} onClick={() => setPanel(r)}>
                  Edit
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
