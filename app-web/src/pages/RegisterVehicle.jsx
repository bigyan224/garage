import { useState } from 'react';
import { api } from '../api.js';
import { invalidateCache } from '../cache.js';
import { ErrorBanner, Field, PrimaryButton, TextInput, VehicleTypeSwitch } from '../components/ui.jsx';

const MAKES_2W = ['Honda', 'Bajaj', 'Yamaha', 'TVS', 'Suzuki', 'Hero'];
const MAKES_CAR = ['Suzuki', 'Hyundai', 'Tata', 'Mahindra', 'Kia', 'Toyota', 'Honda', 'Nissan'];
const PLATE_EXAMPLES = ['Ba 54 Pa 1234', 'BAGMATI A AA 1234'];

function isNepalMobile(v) {
  const d = String(v || '').replace(/[^\d]/g, '').replace(/^977(?=\d{10}$)/, '');
  return /^9[678]\d{8}$/.test(d);
}

export default function RegisterVehicle({ initialPlate = '', onRegistered }) {
  const [plate, setPlate] = useState(initialPlate);
  const [type, setType] = useState('motorcycle');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [year, setYear] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError('');
    if (!plate.trim()) return setError('Number plate is required.');
    if (name.trim().length < 2) return setError('Customer name is required.');
    if (!isNepalMobile(phone)) {
      return setError('Enter a valid Nepal mobile number: exactly 10 digits starting with 96, 97, or 98 (with or without +977).');
    }
    setSaving(true);
    try {
      const vehicle = await api.createVehicle({
        registrationNumber: plate.trim(),
        type,
        make: make.trim(),
        model: model.trim(),
        color: color.trim(),
        year: year.trim() ? Number(year.trim()) : undefined,
        customer: { name: name.trim(), phone: phone.trim(), address: address.trim() },
      });
      invalidateCache('vehicles:');
      invalidateCache('home');
      onRegistered?.(vehicle);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const makes = type === 'car' ? MAKES_CAR : MAKES_2W;

  return (
    <div>
      <ErrorBanner message={error} />
      <div className="cards-2col">
        <div className="card">
          <h3>Vehicle</h3>
          <Field label="Number plate" hint="Old or new format — नेपालीमा पनि लेख्न सकिन्छ">
            <TextInput value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="Ba 54 Pa 1234" autoCapitalize="characters" />
          </Field>
          <div className="preset-wrap">
            {PLATE_EXAMPLES.map((ex) => (
              <button key={ex} type="button" className="preset-chip" onClick={() => setPlate(ex)}>{ex}</button>
            ))}
          </div>
          <Field label="Vehicle type">
            <VehicleTypeSwitch value={type} onChange={setType} />
          </Field>
          <Field label="Make (company)">
            <div className="preset-wrap" style={{ marginBottom: 0 }}>
              {makes.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`preset-chip${make === m ? ' selected' : ''}`}
                  onClick={() => setMake(make === m ? '' : m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className="card">
          <h3>Customer</h3>
          <Field label="Customer name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          </Field>
          <Field label="Mobile number" hint="10 digits starting with 96, 97 or 98">
            <TextInput inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" />
          </Field>
          <Field label="Address (optional)">
            <TextInput value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Town / VDC" />
          </Field>
          <div className="cards-2col">
            <Field label="Model (optional)">
              <TextInput value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Pulsar 150" />
            </Field>
            <Field label="Color (optional)">
              <TextInput value={color} onChange={(e) => setColor(e.target.value)} placeholder="Red" />
            </Field>
          </div>
          <Field label="Year (optional)">
            <TextInput inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2021" />
          </Field>
          <PrimaryButton onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Register vehicle'}</PrimaryButton>
        </div>
      </div>
    </div>
  );
}
