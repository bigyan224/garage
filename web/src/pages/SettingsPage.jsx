import { useEffect, useState } from 'react';
import api from '../api.js';
import { ErrorBar, Spinner } from '../components/ui.jsx';

export default function SettingsPage({ adminEmail, onLogout }) {
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me().then(setMe).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Loading settings…" />;

  return (
    <div>
      <h1 className="page-title">Settings</h1>
      <p className="page-sub">Admin session and server connection details.</p>
      <ErrorBar message={error} />

      <div className="card">
        <h3>Admin account</h3>
        <p style={{ margin: '6px 0' }}>Signed in as: <strong>{me?.email || adminEmail || 'admin'}</strong></p>
        <p className="muted">Login method: email + password (token valid 7 days). Free trial for new garages: <strong>15 days</strong>.</p>
        <div className="row">
          <button className="danger" onClick={onLogout}>Sign out</button>
        </div>
      </div>

      <div className="card">
        <h3>Change admin password</h3>
        <p className="muted">
          The admin email/password lives on the server. To change it, set these environment
          variables on Render (backend service → Environment), then redeploy:
        </p>
        <ul style={{ margin: '8px 0', paddingLeft: 18, lineHeight: 1.9 }}>
          <li><code>ADMIN_EMAIL</code> — admin login email</li>
          <li><code>ADMIN_PASSWORD</code> — new password</li>
          <li><code>ADMIN_JWT_SECRET</code> — any long random string (invalidates old sessions)</li>
        </ul>
        <p className="muted">Defaults are built in so the panel works out of the box; override them before giving the URL to anyone else.</p>
      </div>

      <div className="card">
        <h3>Connection</h3>
        <p style={{ margin: '6px 0' }}>API base URL: <code>{api.base}</code></p>
        <p className="muted">On Vercel this comes from the <code>VITE_API_BASE_URL</code> environment variable. Backend health: <code>/api/v1/health</code> on the same API host.</p>
      </div>

      <div className="card">
        <h3>How locking works</h3>
        <ul style={{ margin: '8px 0', paddingLeft: 18, lineHeight: 1.9 }}>
          <li>New garage → 15-day free trial starts at first sign-in.</li>
          <li>Trial/plan end or <strong>Stop</strong> in this panel → the garage app shows the lock screen (call/WhatsApp to renew) and the API refuses data (402). Data is never deleted.</li>
          <li><strong>+30d</strong> here (or recording a payment with “extend plan”) unlocks it instantly.</li>
        </ul>
      </div>
    </div>
  );
}
