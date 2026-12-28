import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { supabase } from '../supabase.js';
import { useAuth } from '../auth.jsx';
import { SUPPORT_PHONE, SUPPORT_WHATSAPP_URL } from '../config.js';
import { ErrorBanner, Field, PrimaryButton, SecondaryButton, TextInput } from '../components/ui.jsx';

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', gap: 10, padding: '7px 0', alignItems: 'baseline' }}>
      <span style={{ width: 120, color: 'var(--text-muted)', fontSize: 14, flexShrink: 0 }}>{label}</span>
      <span style={{ fontWeight: 700, fontSize: 14 }}>{value}</span>
    </div>
  );
}

export default function Settings() {
  const { email, name } = useAuth();
  const [garageName, setGarageName] = useState('');
  const [garageId, setGarageId] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwError, setPwError] = useState('');
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);

  async function loadMe() {
    setError('');
    try {
      const me = await api.me();
      setGarageName(me.garage?.name || '');
      setGarageId(me.garage?._id || null);
      setSubscription(me.subscription || null);
    } catch (e) {
      setError(e.message);
    }
  }

  async function checkHealth() {
    setChecking(true);
    try {
      setHealth(await api.health());
    } catch {
      setHealth(null);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => { loadMe(); checkHealth(); }, []);

  async function saveName() {
    if (!garageId || garageName.trim().length < 2) return;
    setError('');
    try {
      await api.renameGarage(garageId, garageName.trim());
      await loadMe();
    } catch (e) {
      setError(e.message);
    }
  }

  async function changePassword() {
    setPwMsg('');
    setPwError('');
    if (newPassword.length < 6) return setPwError('Password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return setPwError('Passwords do not match.');
    setPwBusy(true);
    try {
      const { error: e } = await supabase.auth.updateUser({ password: newPassword });
      if (e) throw e;
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg('Password changed.');
    } catch (e) {
      setPwError(e.message || 'Could not change password.');
    } finally {
      setPwBusy(false);
    }
  }

  const planLabel = !subscription
    ? '—'
    : subscription.suspended
      ? 'Suspended'
      : subscription.locked
        ? 'Expired'
        : subscription.onGrace
          ? 'Grace period'
          : subscription.plan === 'active'
            ? 'Active (paid)'
            : subscription.plan === 'trial'
              ? 'Free trial'
              : '—';
  const endsLabel = subscription?.planEndsAt
    ? `${new Date(subscription.planEndsAt).toLocaleDateString('en-GB')} (${new Date(subscription.planEndsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})`
    : '—';
  const timeLeft = !subscription
    ? 'Check connection'
    : subscription.locked
      ? 'Expired'
      : subscription.daysLeft == null
        ? '—'
        : subscription.daysLeft <= 0
          ? 'Ends today'
          : `${subscription.daysLeft} day(s) left`;

  return (
    <div>
      <ErrorBanner message={error} />

      <div className="cards-2col">
        <div>
          <div className="card">
            <h3>Account</h3>
            <Row label="Signed in" value={email || name || 'Signed-in user'} />
            <Field label="Change password">
              <TextInput type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (6+ characters)" autoComplete="new-password" />
            </Field>
            <Field label="Confirm password">
              <TextInput type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Same password again" autoComplete="new-password" />
            </Field>
            {pwError && <div className="alert alert-error">{pwError}</div>}
            {pwMsg && <div className="alert alert-ok">{pwMsg}</div>}
            <PrimaryButton onClick={changePassword} disabled={pwBusy}>{pwBusy ? 'Saving…' : 'Change password'}</PrimaryButton>
          </div>

          <div className="card">
            <h3>Garage help</h3>
            <Row label="Support" value={SUPPORT_PHONE} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a className="btn-secondary" style={{ textAlign: 'center', textDecoration: 'none', background: '#25D366', color: '#fff', border: 0 }} href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer">
                Chat on WhatsApp
              </a>
              <a className="btn-primary" style={{ textAlign: 'center', textDecoration: 'none' }} href={`tel:${SUPPORT_PHONE}`}>
                Call now
              </a>
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <h3>Plan</h3>
            <Row label="Plan" value={planLabel} />
            <Row label="Access until" value={endsLabel} />
            <Row label="Time left" value={timeLeft} />
            {subscription?.onGrace && <Row label="Grace days left" value={`${subscription.graceRemaining ?? 0} of 3`} />}
          </div>

          <div className="card">
            <h3>Garage</h3>
            <Field label="Garage name">
              <TextInput value={garageName} onChange={(e) => setGarageName(e.target.value)} placeholder="e.g. Sharma Auto Works" />
            </Field>
            <PrimaryButton onClick={saveName} disabled={!garageId}>Save name</PrimaryButton>
          </div>

          <div className="card">
            <h3>Server</h3>
            <Row label="API" value={api.base.replace('https://', '')} />
            <Row label="Database" value={health ? health.database : checking ? 'Checking…' : 'Not reachable'} />
            {health?.todayBS && <Row label="Today (BS)" value={health.todayBS} />}
            <SecondaryButton onClick={checkHealth} disabled={checking}>{checking ? 'Checking…' : 'Check connection'}</SecondaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}
