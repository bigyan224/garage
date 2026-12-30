import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import AppButton from '../components/AppButton';
import GoogleG from '../components/GoogleG';
import DetailHeader from '../components/DetailHeader';
import TextField from '../components/TextField';
import FormScrollView from '../components/FormScrollView';
import { ErrorBanner, LoadingState } from '../components/StateViews';
import { theme } from '../theme';
import { supabase, OAUTH_REDIRECT_URL } from '../auth/supabase';
import { PRIVACY_URL, TERMS_URL } from '../config';
import { useAuthState } from '../auth/useAuthState';

// Required so OAuth/browser sessions can complete and return to the app.
WebBrowser.maybeCompleteAuthSession();
WebBrowser.warmUpAsync();

function errMsg(e, fallback) {
  return e?.message || fallback;
}

async function netError() {
  const net = await NetInfo.fetch().catch(() => null);
  return net && net.isConnected === false
    ? 'You are offline — connect to the internet to sign in. Records on this phone stay available.'
    : null;
}

export default function SignInScreen() {
  const { isLoaded: authLoaded, isSignedIn } = useAuthState();

  // Single post-login navigation owner. Once Supabase reports a
  // session, leave sign-in exactly once. Handlers must NOT also call
  // router.back(): deep links, session restore, and back navigation
  // can race and land the user back on this screen.
  useEffect(() => {
    if (authLoaded && isSignedIn) {
      router.replace('/');
    }
  }, [authLoaded, isSignedIn]);

  const [mode, setMode] = useState('sign-in'); // 'sign-in' | 'sign-up'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Forgot password: email -> link/code -> new password (updateUser).
  const [resetMode, setResetMode] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const loaded = authLoaded;

  async function handleGoogle() {
    if (googleBusy) return;
    setError('');
    const offline = await netError();
    if (offline) return setError(offline);
    setGoogleBusy(true);
    try {
      // Supabase builds the provider URL; the system browser handles
      // Google, then redirects to garagekhata://auth/callback?code=…
      // (registered in Supabase dashboard + app scheme).
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: OAUTH_REDIRECT_URL, skipBrowserRedirect: true },
      });
      if (oauthError) throw oauthError;
      const result = await WebBrowser.openAuthSessionAsync(data.url, OAUTH_REDIRECT_URL);
      if (result.type !== 'success') return; // user dismissed — not an error
      const url = result.url || '';
      const params = Linking.parse(url);
      const codeParam = params.queryParams?.code;
      if (!codeParam) throw new Error('Google sign-in did not return a code. Try again.');
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(codeParam);
      if (exchangeError) throw exchangeError;
      // Session now exists -> isSignedIn effect navigates home.
    } catch (e) {
      const msg = errMsg(e, 'Google sign-in failed');
      if (!/cancel/i.test(msg)) setError(msg);
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleSignIn() {
    setError('');
    const offline = await netError();
    if (offline) return setError(offline);
    setBusy(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      if (!data.session) {
        setError('Sign-in needs email verification. Check your inbox or create the account again.');
      }
      // Session -> isSignedIn effect navigates home.
    } catch (e) {
      setError(errMsg(e, 'Sign-in failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSendResetCode() {
    if (!email.trim()) return setError('Enter your email first.');
    setError('');
    setResetBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: OAUTH_REDIRECT_URL,
      });
      if (resetError) throw resetError;
      setCodeSent(true);
    } catch (e) {
      setError(errMsg(e, 'Could not send reset email'));
    } finally {
      setResetBusy(false);
    }
  }

  async function handleResetWithCode() {
    if (!resetCode.trim() || resetPassword.length < 8) {
      return setError('Enter the code from your email and a new password (8+ characters).');
    }
    setError('');
    setResetBusy(true);
    try {
      // Recovery links carry the code in the deep link; OTP exchange
      // works when the project sends a code instead of only a link.
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: resetCode.trim(),
        type: 'recovery',
      });
      if (verifyError) throw verifyError;
      const { error: updateError } = await supabase.auth.updateUser({ password: resetPassword });
      if (updateError) throw updateError;
      // Signed in now -> isSignedIn effect navigates home.
    } catch (e) {
      setError(errMsg(e, 'Password reset failed'));
    } finally {
      setResetBusy(false);
    }
  }

  async function handleSignUpStart() {
    setError('');
    const offline = await netError();
    if (offline) return setError(offline);
    setBusy(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: OAUTH_REDIRECT_URL },
      });
      if (signUpError) throw signUpError;
      if (data.session) {
        // Email confirmation disabled -> signed in immediately.
        return;
      }
      // Confirmation email sent -> verify by code or open the link.
      setVerifying(true);
    } catch (e) {
      setError(errMsg(e, 'Sign-up failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    if (!code.trim()) return setError('Enter the code from your email.');
    setError('');
    setBusy(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'signup',
      });
      if (verifyError) throw verifyError;
      // Session established -> isSignedIn effect navigates home.
    } catch (e) {
      setError(errMsg(e, 'Verification failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <DetailHeader title="Sign in" />
      {!loaded ? (
        <LoadingState message="Loading sign-in…" />
      ) : (
        <FormScrollView contentContainerStyle={styles.container}>
          <Text style={styles.title}>Garage sign in</Text>
          <Text style={styles.sub}>
            Sign in so your garage data syncs securely. Offline work still saves on this phone.
          </Text>
          <Text style={styles.legalLine}>
            By signing in you agree to our{' '}
            <Text style={styles.legalLink} onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}>
              Terms of Service
            </Text>{' '}
            and{' '}
            <Text style={styles.legalLink} onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}>
              Privacy Policy
            </Text>
            .
          </Text>

          <ErrorBanner message={error} />

          {resetMode ? (
            <>
              <Text style={styles.cardTitle}>Reset password</Text>
              <Text style={styles.sub}>
                {codeSent
                  ? 'Tap the reset link in your email (it opens this app), or enter the code here.'
                  : 'Enter your email, tap Send reset email, then open the link we send.'}
              </Text>
              <TextField
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@garage.com"
                autoCapitalize="none"
                keyboardType="email-address"
              />
              {!codeSent ? (
                <AppButton title="Send reset email" onPress={handleSendResetCode} loading={resetBusy} />
              ) : (
                <>
                  <TextField
                    label="Reset code (if your email has one)"
                    value={resetCode}
                    onChangeText={setResetCode}
                    keyboardType="number-pad"
                    placeholder="123456"
                  />
                  <TextField
                    label="New password"
                    value={resetPassword}
                    onChangeText={setResetPassword}
                    placeholder="New password (8+ characters)"
                    secureTextEntry
                  />
                  <AppButton title="Set new password" onPress={handleResetWithCode} loading={resetBusy} />
                </>
              )}
              <AppButton
                title="Back to sign in"
                variant="secondary"
                onPress={() => {
                  setResetMode(false);
                  setCodeSent(false);
                  setResetCode('');
                  setResetPassword('');
                  setError('');
                }}
                style={styles.switchBtn}
              />
            </>
          ) : verifying ? (
            <>
              <TextField
                label="Verification code"
                hint={`We emailed a code to ${email.trim()}. Or tap the link in that email to open the app signed in.`}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                placeholder="123456"
              />
              <AppButton title="Verify email" onPress={handleVerify} loading={busy} />
            </>
          ) : (
            <>
              <Pressable
                onPress={handleGoogle}
                disabled={googleBusy}
                style={({ pressed }) => [styles.googleBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
              >
                <GoogleG size={20} />
                <Text style={styles.googleText}>
                  {googleBusy ? 'Opening Google…' : 'Continue with Google'}
                </Text>
              </Pressable>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <TextField
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@garage.com"
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextField
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                secureTextEntry
              />
              {mode === 'sign-in' ? (
                <>
                  <AppButton title="Sign in" onPress={handleSignIn} loading={busy} />
                  <Pressable onPress={() => { setResetMode(true); setError(''); }} style={styles.forgotBtn}>
                    <Text style={styles.forgotText}>Forgot password?</Text>
                  </Pressable>
                  <AppButton
                    title="Create account instead"
                    variant="secondary"
                    onPress={() => setMode('sign-up')}
                    style={styles.switchBtn}
                  />
                </>
              ) : (
                <>
                  <AppButton title="Create account" onPress={handleSignUpStart} loading={busy} />
                  <AppButton
                    title="I already have an account"
                    variant="secondary"
                    onPress={() => setMode('sign-in')}
                    style={styles.switchBtn}
                  />
                </>
              )}
            </>
          )}
        </FormScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  container: { padding: theme.spacing.md, backgroundColor: theme.colors.background },
  title: { fontSize: theme.fontSize.xxl, fontWeight: '800', color: theme.colors.text },
  sub: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginTop: 4, marginBottom: theme.spacing.md },
  legalLine: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, lineHeight: 20, marginBottom: theme.spacing.md },
  legalLink: { color: theme.colors.primary, fontWeight: '800', textDecorationLine: 'underline' },
  switchBtn: { marginTop: theme.spacing.sm },
  cardTitle: { fontSize: theme.fontSize.xl, fontWeight: '800', color: theme.colors.text, marginBottom: theme.spacing.xs },
  forgotBtn: { alignSelf: 'center', paddingVertical: theme.spacing.sm },
  forgotText: { color: theme.colors.primary, fontSize: theme.fontSize.sm, fontWeight: '700' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    minHeight: 54,
    borderRadius: theme.radius,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  googleText: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text },
  divider: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: theme.colors.border },
  dividerText: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
