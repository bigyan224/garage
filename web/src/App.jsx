import { useEffect, useState } from 'react';
import api, { setToken, setUnauthorizedHandler } from './api.js';
import { clearCache } from './cache.js';
import Overview from './pages/Overview.jsx';
import Garages from './pages/Garages.jsx';
import GarageDetail from './pages/GarageDetail.jsx';
import Renewals from './pages/Renewals.jsx';
import Payments from './pages/Payments.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { ErrorBar } from './components/ui.jsx';

const NAV = [
  { id: 'overview', label: '🏠 Overview' },
  { id: 'garages', label: '🏍️ Garages' },
  { id: 'renewals', label: '🔔 Renewals due' },
  { id: 'payments', label: '💰 Payments' },
  { id: 'settings', label: '⚙️ Settings' },
];

function Login({ onLogin }) {
  const [email, setEmail] = useState('bigyanacharya224@gmail.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api.login(email.trim(), password);
      setToken(data.token);
      localStorage.setItem('gk_admin_email', data.admin?.email || email.trim());
      onLogin(data.admin?.email || email.trim());
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>GarageKhata Admin</h1>
        <p className="sub">Login with your admin email and password.</p>
        <ErrorBar message={error} />
        <form onSubmit={submit}>
          <label className="field">
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </label>
          <label className="field">
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" required />
          </label>
          <button type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [adminEmail, setAdminEmail] = useState(localStorage.getItem('gk_admin_email') || '');
  const [authed, setAuthed] = useState(Boolean(localStorage.getItem('gk_admin_token')));
  const [page, setPage] = useState('overview');
  const [garageId, setGarageId] = useState(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken('');
      clearCache();
      setAuthed(false);
      setGarageId(null);
    });
  }, []);

  useEffect(() => {
    if (!authed) return;
    api.me().then((me) => {
      if (me.email) {
        setAdminEmail(me.email);
        localStorage.setItem('gk_admin_email', me.email);
      }
    }).catch(() => {});
  }, [authed]);

  function logout() {
    setToken('');
    clearCache();
    localStorage.removeItem('gk_admin_email');
    setAuthed(false);
    setGarageId(null);
  }

  function openGarage(id) {
    setGarageId(id);
  }

  if (!authed) {
    return <Login onLogin={(email) => { setAdminEmail(email); setAuthed(true); }} />;
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">GarageKhata</div>
        <div className="sub">Admin panel</div>
        {NAV.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${page === item.id && !garageId ? 'active' : ''}`}
            onClick={() => { setPage(item.id); setGarageId(null); }}
          >
            {item.label}
          </button>
        ))}
        <div className="spacer" />
        <div className="admin-email">{adminEmail || 'admin'}</div>
        <button className="nav-item" onClick={logout}>🚪 Sign out</button>
      </aside>
      <main className="main">
        {garageId && (
          <GarageDetail
            id={garageId}
            onBack={() => setGarageId(null)}
            onDeleted={() => { setGarageId(null); setPage('garages'); }}
          />
        )}
        {/* Tab pages stay mounted (display:none) like the mobile app:
            switching tabs never remounts or refetches by itself. Each
            page revalidates on becoming active only if its cache entry
            is older than the short stale window (see useCached). */}
        <div style={page === 'overview' && !garageId ? undefined : { display: 'none' }} aria-hidden={page !== 'overview' || Boolean(garageId)}>
          <Overview active={page === 'overview' && !garageId} onOpenGarage={openGarage} />
        </div>
        <div style={page === 'garages' && !garageId ? undefined : { display: 'none' }} aria-hidden={page !== 'garages' || Boolean(garageId)}>
          <Garages active={page === 'garages' && !garageId} onOpenGarage={openGarage} />
        </div>
        <div style={page === 'renewals' && !garageId ? undefined : { display: 'none' }} aria-hidden={page !== 'renewals' || Boolean(garageId)}>
          <Renewals active={page === 'renewals' && !garageId} onOpenGarage={openGarage} />
        </div>
        <div style={page === 'payments' && !garageId ? undefined : { display: 'none' }} aria-hidden={page !== 'payments' || Boolean(garageId)}>
          <Payments active={page === 'payments' && !garageId} onOpenGarage={openGarage} />
        </div>
        <div style={page === 'settings' && !garageId ? undefined : { display: 'none' }} aria-hidden={page !== 'settings' || Boolean(garageId)}>
          <SettingsPage active={page === 'settings' && !garageId} adminEmail={adminEmail} onLogout={logout} />
        </div>
      </main>
    </div>
  );
}
