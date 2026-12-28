import { useEffect, useRef, useState } from 'react';
import { clearCache } from './cache.js';
import { AuthProvider, useAuth } from './auth.jsx';
import { supabase } from './supabase.js';
import { api } from './api.js';
import { PRIVACY_URL, RENEW_WHATSAPP_URL, SUPPORT_PHONE, TERMS_URL, TERMS_VERSION } from './config.js';
import SignIn from './pages/SignIn.jsx';
import Home from './pages/Home.jsx';
import Vehicles from './pages/Vehicles.jsx';
import RegisterVehicle from './pages/RegisterVehicle.jsx';
import Reports from './pages/Reports.jsx';
import Dues from './pages/Dues.jsx';
import VehicleDetail from './pages/VehicleDetail.jsx';
import Settings from './pages/Settings.jsx';
import { ErrorBanner, LoadingCenter, PrimaryButton, SecondaryButton } from './components/ui.jsx';
import { IconChart, IconHome, IconPlus, IconSearch, IconSettings, IconWallet } from './components/Icons.jsx';

const NAV = [
  { id: 'home', label: 'Home', icon: <IconHome width={24} height={24} /> },
  { id: 'vehicles', label: 'Vehicles', icon: <IconSearch width={24} height={24} /> },
  { id: 'register', label: 'Register', icon: <IconPlus width={24} height={24} />, center: true },
  { id: 'reports', label: 'Reports', icon: <IconChart width={24} height={24} /> },
  { id: 'dues', label: 'Dues', icon: <IconWallet width={24} height={24} /> },
  { id: 'settings', label: 'Settings', icon: <IconSettings width={24} height={24} />, isSettings: true },
];
const TITLES = { home: 'GarageKhata', vehicles: 'Vehicles', register: 'Register vehicle', reports: 'Reports', dues: 'Dues', settings: 'Settings', detail: 'Vehicle' };

// Local acceptance cache (offline gate decisions), per user id.
function termsKey(userId) {
  return `gk_terms_${userId || 'anon'}`;
}
function readLocalTerms(userId) {
  try {
    return Number(localStorage.getItem(termsKey(userId)) || 0) >= TERMS_VERSION;
  } catch {
    return false;
  }
}
function writeLocalTerms(userId) {
  try {
    localStorage.setItem(termsKey(userId), String(TERMS_VERSION));
  } catch {}
}

function TermsGate({ userId, onAccepted }) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function agree() {
    if (busy || !checked) return;
    setBusy(true);
    setError('');
    try {
      await api.acceptTerms(TERMS_VERSION);
      writeLocalTerms(userId);
      onAccepted();
    } catch (e) {
      setError(e.message || 'Could not record acceptance. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap" style={{ background: 'var(--background)', alignItems: 'flex-start' }}>
      <div className="auth-card" style={{ boxShadow: 'none', border: '1px solid var(--border)' }}>
        <p className="muted" style={{ marginTop: 0, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1 }}>GarageKhata</p>
        <h1 style={{ fontSize: 22 }}>Terms of Service</h1>
        <p className="sub">Please read and accept our terms before using GarageKhata.</p>
        <div className="card" style={{ boxShadow: 'none' }}>
          <p style={{ marginTop: 0 }}>• 15-day free trial, then a paid subscription (renew via the seller). When it ends, records lock — they are never deleted and reopen after renewal.</p>
          <p>• Your records are yours; they sync to our servers for offline work and backup.</p>
          <p style={{ marginBottom: 0 }}>• Bill accuracy and tax compliance (including PAN/VAT) are your responsibility.</p>
          <p><a href={TERMS_URL} target="_blank" rel="noreferrer">Read the full Terms of Service →</a></p>
          <p style={{ marginBottom: 0 }}><a href={PRIVACY_URL} target="_blank" rel="noreferrer">Read the Privacy Policy →</a></p>
        </div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 14, cursor: 'pointer' }}>
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2 }} />
          <span>I have read and agree to the Terms of Service and Privacy Policy.</span>
        </label>
        <ErrorBanner message={error} />
        <PrimaryButton onClick={agree} disabled={!checked || busy}>{busy ? 'Recording…' : 'I agree — continue'}</PrimaryButton>
      </div>
    </div>
  );
}

function LockedScreen({ subscription, garageName, onRetry }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const suspended = subscription?.suspended;
  const graceRemaining = subscription?.graceRemaining;
  const canExtend = !suspended && (graceRemaining === undefined || graceRemaining > 0);

  async function extend() {
    setBusy(true);
    setError('');
    try {
      await api.graceExtend();
      onRetry?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lock-wrap">
      <div className="lock-icon" aria-hidden="true">🔒</div>
      <h1 className="lock-title">{suspended ? 'Garage suspended' : 'Your free trial has ended'}</h1>
      <p className="lock-msg">
        {suspended
          ? `${garageName} has been stopped by the seller. Your garage data is safe and nothing is deleted — contact us to restore access.`
          : `The 15-day free trial for ${garageName} has ended. Your garage data is safe and nothing is deleted — contact us to renew and keep using GarageKhata.`}
      </p>
      {subscription?.planEndsAt && (
        <p className="muted">Plan ended: {new Date(subscription.planEndsAt).toLocaleDateString('en-GB')}</p>
      )}
      <ErrorBanner message={error} />
      {canExtend && (
        <>
          <PrimaryButton onClick={extend} disabled={busy} style={{ background: 'var(--warning)', marginBottom: 8 }}>
            {busy ? 'Extending…' : 'Extend 1 more day'}
          </PrimaryButton>
          <p className="muted">
            {graceRemaining !== undefined ? `1 extra day to finish your work. Grace days left: ${graceRemaining} of 3.` : '1 extra day to finish your work.'}
          </p>
        </>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <a className="btn-secondary" style={{ textAlign: 'center', textDecoration: 'none', background: '#25D366', color: '#fff', border: 0 }} href={RENEW_WHATSAPP_URL} target="_blank" rel="noreferrer">
          WhatsApp to renew
        </a>
        <a className="btn-primary" style={{ textAlign: 'center', textDecoration: 'none' }} href={`tel:${SUPPORT_PHONE}`}>
          Call {SUPPORT_PHONE}
        </a>
        <SecondaryButton onClick={onRetry}>I have renewed — check again</SecondaryButton>
        <button
          type="button"
          className="link-btn"
          onClick={async () => { await supabase.auth.signOut(); }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

function InstallHint() {
  const [deferred, setDeferred] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem('gk_install_dismissed') === '1'; } catch { return false; }
  });
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const on撮影 = (e) => { e.preventDefault(); setDeferred(e); };
    window.addEventListener('beforeinstallprompt', on撮影);
    const ua = navigator.userAgent || '';
    const isIosDevice = /iphone|ipad|ipod/i.test(ua) && !window.MSStream;
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    setIos(isIosDevice && !standalone);
    return () => window.removeEventListener('beforeinstallprompt', on撮影);
  }, []);

  if (dismissed) return null;
  if (!deferred && !ios) return null;

  function dismiss() {
    try { localStorage.setItem('gk_install_dismissed', '1'); } catch {}
    setDismissed(true);
  }

  async function install() {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      setDeferred(null);
      dismiss();
    }
  }

  return (
    <div className="install-hint" role="region" aria-label="Install GarageKhata">
      <span style={{ flex: 1 }}>
        {ios
          ? 'Install GarageKhata: tap Share → “Add to Home Screen”.'
          : 'Install GarageKhata on this device for offline access.'}
      </span>
      {deferred && (
        <button type="button" className="ios-btn" onClick={install}>Install</button>
      )}
      <button type="button" onClick={dismiss} aria-label="Dismiss install hint">×</button>
    </div>
  );
}

function Shell() {
  const { isLoaded, isSignedIn, userId, email } = useAuth();
  const [page, setPage] = useState('home');
  const [detailId, setDetailId] = useState(null);
  const [registerPlate, setRegisterPlate] = useState('');
  const [me, setMe] = useState(null);
  const [meError, setMeError] = useState('');
  const [loadingMe, setLoadingMe] = useState(true);
  const [graceDismissed, setGraceDismissed] = useState(false);
  const [termsVersion, setTermsVersion] = useState(0);

  async function loadMe() {
    setLoadingMe(true);
    setMeError('');
    try {
      const data = await api.me();
      setMe(data);
      setTermsVersion(Number(data.garage?.termsAcceptedVersion) || 0);
      if (data.garage?.termsAcceptedVersion >= TERMS_VERSION) writeLocalTerms(userId);
    } catch (e) {
      setMeError(e.message);
    } finally {
      setLoadingMe(false);
    }
  }

  useEffect(() => {
    if (isSignedIn) loadMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, userId]);

  // Sign-out must wipe the in-memory cache (no cross-account leakage).
  const prevSignedIn = useRef(false);
  useEffect(() => {
    if (prevSignedIn.current && !isSignedIn) clearCache();
    prevSignedIn.current = isSignedIn;
  }, [isSignedIn]);

  function navigate(id) {
    setDetailId(null);
    setPage(id);
  }
  function openVehicle(id) {
    if (!id) return;
    setDetailId(id);
    setPage('detail');
  }
  function goRegister(plate = '') {
    setRegisterPlate(plate || '');
    setDetailId(null);
    setPage('register');
  }

  if (!isLoaded) return <LoadingCenter label="Loading GarageKhata…" />;
  if (!isSignedIn) return <SignIn />;

  const subscription = me?.subscription || null;
  const garageName = me?.garage?.name || 'Your garage';
  const termsOk = termsVersion >= TERMS_VERSION || readLocalTerms(userId);
  const locked = Boolean(subscription?.locked && !subscription?.isAdmin);
  const onGrace = Boolean(subscription?.onGrace && !subscription?.isAdmin);

  if (!termsOk && !loadingMe) {
    return <TermsGate userId={userId} onAccepted={() => { setTermsVersion(TERMS_VERSION); loadMe(); }} />;
  }
  if (locked) {
    return <LockedScreen subscription={subscription} garageName={garageName} onRetry={loadMe} />;
  }

  const title = detailId ? TITLES.detail : TITLES[page] || 'GarageKhata';

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">GarageKhata</div>
        <div className="sub">{garageName}</div>
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`side-item${page === n.id && !detailId ? ' active' : ''}`}
            onClick={() => navigate(n.id)}
            style={{ display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <span aria-hidden="true" style={{ display: 'inline-flex' }}>{n.icon}</span> {n.label}
          </button>
        ))}
        <div className="spacer" />
        <div className="account-email">{email}</div>
        <button type="button" className="side-item" onClick={async () => { await supabase.auth.signOut(); }}>
          Sign out
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <h1>{title}</h1>
          {meError ? <span className="muted">offline</span> : <span className="conn-dot" title="Connected" />}
          <button
            type="button"
            className="icon-btn"
            onClick={() => navigate('settings')}
            aria-label="Settings"
            title="Settings"
          >
            <IconSettings width={22} height={22} />
          </button>
        </header>

        {onGrace && !graceDismissed && (
          <div className="grace-banner">
            <span style={{ flex: 1 }}>
              Grace time only — the app locks soon. Call or WhatsApp us now to subscribe before it locks again.
            </span>
            <a href={`tel:${SUPPORT_PHONE}`}>Call</a>
            <a href={RENEW_WHATSAPP_URL} target="_blank" rel="noreferrer">WhatsApp</a>
            <button type="button" onClick={() => setGraceDismissed(true)} aria-label="Dismiss warning" style={{ background: 'transparent', border: 0, color: '#fff', fontSize: 16 }}>×</button>
          </div>
        )}

        <main className="content">
          {/* Keep tab pages mounted (display:none) like the app's tab
              navigator — switching tabs never unmounts or refetches. */}
          <div style={page === 'home' ? undefined : { display: 'none' }} aria-hidden={page !== 'home'}>
            <Home navigate={navigate} onOpenVehicle={openVehicle} />
          </div>
          <div style={page === 'vehicles' ? undefined : { display: 'none' }} aria-hidden={page !== 'vehicles'}>
            <Vehicles onOpenVehicle={openVehicle} onRegister={goRegister} />
          </div>
          <div style={page === 'register' ? undefined : { display: 'none' }} aria-hidden={page !== 'register'}>
            <RegisterVehicle initialPlate={registerPlate} onRegistered={(v) => openVehicle(v?._id || v?.clientId)} />
          </div>
          <div style={page === 'reports' ? undefined : { display: 'none' }} aria-hidden={page !== 'reports'}>
            <Reports onOpenVehicle={openVehicle} />
          </div>
          <div style={page === 'dues' ? undefined : { display: 'none' }} aria-hidden={page !== 'dues'}>
            <Dues />
          </div>
          <div style={page === 'settings' ? undefined : { display: 'none' }} aria-hidden={page !== 'settings'}>
            <Settings />
          </div>
          {page === 'detail' && detailId && (
            <VehicleDetail vehicleId={detailId} onBack={() => navigate('vehicles')} />
          )}
        </main>

        <nav className="bottom-nav" aria-label="Main navigation">
          {NAV.filter((n) => !n.isSettings).map((n) => (
            <button
              key={n.id}
              type="button"
              className={page === n.id && !detailId ? 'active' : ''}
              onClick={() => navigate(n.id)}
              aria-label={n.label}
            >
              {n.center ? (
                <span className="nav-center" aria-hidden="true"><IconPlus width={24} height={24} /></span>
              ) : (
                <span className="nav-icon" aria-hidden="true">{n.icon}</span>
              )}
              <span>{n.label}</span>
            </button>
          ))}
        </nav>

        <InstallHint />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
