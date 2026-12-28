import { useState } from 'react';
import { supabase, OAUTH_REDIRECT_URL } from '../supabase.js';
import { PRIVACY_URL, TERMS_URL } from '../config.js';
import { ErrorBanner, Field, PrimaryButton, SecondaryButton, TextInput } from '../components/ui.jsx';
import GoogleG from '../components/GoogleG.jsx';

export default function SignIn() {
  const [mode, setMode] = useState('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleGoogle() {
    setError('');
    const { error: e } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: OAUTH_REDIRECT_URL },
    });
    if (e) setError(e.message);
  }

  async function handleSignIn() {
    setError('');
    setBusy(true);
    try {
      const { data, error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (e) throw e;
      if (!data.session) setError('Sign-in needs email verification. Check your inbox or create the account again.');
    } catch (err) {
      setError(err.message || 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp() {
    setError('');
    setBusy(true);
    try {
      const { data, error: e } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: OAUTH_REDIRECT_URL },
      });
      if (e) throw e;
      if (!data.session) setVerifying(true);
    } catch (err) {
      setError(err.message || 'Sign-up failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    setError('');
    setBusy(true);
    try {
      const { error: e } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'signup',
      });
      if (e) throw e;
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setError('');
    setBusy(true);
    try {
      const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: OAUTH_REDIRECT_URL,
      });
      if (e) throw e;
      setSent(true);
    } catch (err) {
      setError(err.message || 'Could not send reset email');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1>GarageKhata</h1>
        <p className="sub">Sign in so your garage data syncs securely. Works on phone, tablet and computer.</p>
        <p className="legal-line">
          By signing in you agree to our <a href={TERMS_URL} target="_blank" rel="noreferrer">Terms of Service</a>{' '}
          and <a href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy Policy</a>.
        </p>
        <ErrorBanner message={error} />

        {resetMode ? (
          <>
            <h3 style={{ marginTop: 0 }}>Reset password</h3>
            <p className="sub">
              {sent ? 'We emailed you a reset link. Open it to set a new password.' : 'Enter your email and we will send a reset link.'}
            </p>
            <Field label="Email">
              <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@garage.com" autoComplete="email" />
            </Field>
            {!sent && <PrimaryButton onClick={handleReset} disabled={busy}>{busy ? 'Sending…' : 'Send reset email'}</PrimaryButton>}
            <button type="button" className="link-btn" onClick={() => { setResetMode(false); setSent(false); setError(''); }}>
              Back to sign in
            </button>
          </>
        ) : verifying ? (
          <>
            <Field label="Verification code" hint={`We emailed a code to ${email.trim()}.`}>
              <TextInput inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
            </Field>
            <PrimaryButton onClick={handleVerify} disabled={busy}>{busy ? 'Verifying…' : 'Verify email'}</PrimaryButton>
          </>
        ) : (
          <>
            <button type="button" className="google-btn" onClick={handleGoogle}>
              <GoogleG size={20} /> Continue with Google
            </button>
            <Field label="Email">
              <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@garage.com" autoComplete="email" />
            </Field>
            <Field label="Password">
              <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} />
            </Field>
            {mode === 'sign-in' ? (
              <>
                <PrimaryButton onClick={handleSignIn} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</PrimaryButton>
                <div style={{ textAlign: 'center' }}>
                  <button type="button" className="link-btn" onClick={() => { setResetMode(true); setError(''); }}>
                    Forgot password?
                  </button>
                </div>
                <SecondaryButton onClick={() => setMode('sign-up')}>Create account instead</SecondaryButton>
              </>
            ) : (
              <>
                <PrimaryButton onClick={handleSignUp} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</PrimaryButton>
                <SecondaryButton onClick={() => setMode('sign-in')}>I already have an account</SecondaryButton>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
