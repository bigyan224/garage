import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import NetInfo from '@react-native-community/netinfo';
import { useAuth, useOAuth } from '@clerk/expo';
import { useSignIn, useSignUp } from '@clerk/expo/legacy';
import { router } from 'expo-router';
import AppButton from '../components/AppButton';
import GoogleG from '../components/GoogleG';
import DetailHeader from '../components/DetailHeader';
import TextField from '../components/TextField';
import { ErrorBanner, LoadingState } from '../components/StateViews';
import { theme } from '../theme';

// Required so OAuth/browser sessions can complete and return to the app.
WebBrowser.maybeCompleteAuthSession();

function errMsg(e, fallback) {
  return e?.errors?.[0]?.longMessage || e?.message || fallback;
}

export default function SignInScreen() {
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();

  // Single post-login navigation owner. Once Clerk reports signed-in,
  // leave sign-in exactly once. Individual handlers must NOT also call
  // router.back(): OAuth redirects, setActive, and back navigation can
  // race and land the user back on this screen.
  useEffect(() => {
    if (authLoaded && isSignedIn) {
      router.replace('/');
    }
  }, [authLoaded, isSignedIn]);
  const { isLoaded: signUpLoaded, signUp, setActive: setActiveUp } = useSignUp();
  const { startOAuthFlow } = useOAuth({ strategy: 'oauth_google' });

  const [mode, setMode] = useState('sign-in'); // 'sign-in' | 'sign-up'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Second-step verification (new device): Clerk parks the sign-in in
  // needs_first_factor; the email code is only sent after prepare.
  const [googleBusy, setGoogleBusy] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifySent, setVerifySent] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Forgot password: email -> code -> new password.
  const [resetMode, setResetMode] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const loaded = signInLoaded && signUpLoaded && authLoaded;

  async function ready() {
    if (loaded && signIn && signUp && setActive && setActiveUp) return true;
    const net = await NetInfo.fetch().catch(() => null);
    setError(
      net && net.isConnected === false
        ? 'You are offline — connect to the internet to sign in. Records on this phone stay available.'
        : 'Sign-in is still starting. Wait a moment and try again.'
    );
    return false;
  }

  // Clerk method calls must never crash the screen ("undefined is not a
  // function" hid real errors before). Every call goes through here so a
  // missing/mismatched method surfaces as a readable message instead.
  async function safeCall(fn, fallback) {
    if (typeof fn !== 'function') {
      throw new Error('Sign-in service is unavailable on this device. Force-close and reopen the app, then try again.');
    }
    try {
      return await fn();
    } catch (e) {
      throw new Error(errMsg(e, fallback));
    }
  }

  async function handleGoogle() {
    if (googleBusy) return;
    setError('');
    setGoogleBusy(true);

    const timeout = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('Google sign-in timed out. Check Settings — you may already be signed in.')),
        60000
      )
    );

    try {
      // Native OAuth flow (same wiring as store-pos): Clerk redirects to
      // garage://oauth-native-callback, the SDK completes the session and
      // startOAuthFlow resolves with createdSessionId. Requires the
      // Android package registered with Clerk (done) + a build carrying
      // the @clerk/expo plugin intent filter.
      // No explicit scheme: Linking.createURL yields exp+garage://… in
      // Expo Go (which CAN receive the redirect) and garage://… in
      // built apps. Forcing scheme:'garage' breaks Expo Go OAuth return.
      const redirectUrl = Linking.createURL('/oauth-native-callback');
      const { createdSessionId, setActive: setSessionActive } = await safeCall(
        () => Promise.race([startOAuthFlow({ redirectUrl }), timeout]),
        'Google sign-in failed'
      );
      if (createdSessionId) {
        await safeCall(() => setSessionActive({ session: createdSessionId }), 'Could not activate session');
        // Navigation is handled by the isSignedIn effect above.
      }
    } catch (e) {
      // Dismissing the browser ("cancel") is not an error worth showing.
      const msg = errMsg(e, 'Google sign-in failed');
      if (!/cancel/i.test(msg)) setError(msg);
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleSignIn() {
    if (!(await ready())) return;
    setError('');
    setVerifySent(false);
    setVerifyCode('');
    setBusy(true);
    try {
      const attempt = await safeCall(
        () => signIn.create({ identifier: email.trim(), password }),
        'Sign-in failed'
      );
      if (attempt.status === 'complete') {
        await safeCall(() => setActive({ session: attempt.createdSessionId }), 'Could not activate session');
        return;
      }
      const emailCode = (attempt.supportedFirstFactors || []).find(
        (f) => f.strategy === 'email_code'
      );
      if (attempt.status === 'needs_first_factor' && emailCode) {
        await safeCall(
          () =>
            signIn.prepareFirstFactor({
              strategy: 'email_code',
              emailAddressId: emailCode.emailAddressId,
            }),
          'Could not send verification code'
        );
        setVerifySent(true);
        return;
      }
      setError('Sign-in needs another step. Use "Create account" or check your email.');
    } catch (e) {
      setError(errMsg(e, 'Sign-in failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifySignIn() {
    if (!(await ready())) return;
    if (!verifyCode.trim()) {
      setError('Enter the code from your email.');
      return;
    }
    setError('');
    setVerifyBusy(true);
    try {
      const attempt = await safeCall(
        () =>
          signIn.attemptFirstFactor({
            strategy: 'email_code',
            code: verifyCode.trim(),
          }),
        'Verification failed'
      );
      if (attempt.status === 'complete') {
        await safeCall(() => setActive({ session: attempt.createdSessionId }), 'Could not activate session');
      } else {
        setError('Verification incomplete. Try again.');
      }
    } catch (e) {
      setError(errMsg(e, 'Verification failed'));
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleSendResetCode() {
    if (!(await ready())) return;
    if (!email.trim()) {
      setError('Enter your email first.');
      return;
    }
    setError('');
    setResetBusy(true);
    try {
      await safeCall(
        () => signIn.create({ strategy: 'reset_password_email_code', identifier: email.trim() }),
        'Could not send reset code'
      );
      setCodeSent(true);
    } catch (e) {
      setError(errMsg(e, 'Could not send reset code'));
    } finally {
      setResetBusy(false);
    }
  }

  async function handleResetPassword() {
    if (!(await ready())) return;
    if (!resetCode.trim() || resetPassword.length < 8) {
      setError('Enter the code and a new password (8+ characters).');
      return;
    }
    setError('');
    setResetBusy(true);
    try {
      const attempt = await safeCall(
        () =>
          signIn.attemptFirstFactor({
            strategy: 'reset_password_email_code',
            code: resetCode.trim(),
            password: resetPassword,
          }),
        'Password reset failed'
      );
      if (attempt.status === 'complete') {
        await safeCall(() => setActive({ session: attempt.createdSessionId }), 'Could not activate session');
      } else {
        setError('Verification incomplete. Try again.');
      }
    } catch (e) {
      setError(errMsg(e, 'Password reset failed'));
    } finally {
      setResetBusy(false);
    }
  }

  async function handleSignUpStart() {
    if (!(await ready())) return;
    setError('');
    setBusy(true);
    try {
      await safeCall(() => signUp.create({ emailAddress: email.trim(), password }), 'Sign-up failed');
      await safeCall(
        () => signUp.prepareEmailAddressVerification({ strategy: 'email_code' }),
        'Could not send verification code'
      );
      setVerifying(true);
    } catch (e) {
      setError(errMsg(e, 'Sign-up failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    if (!(await ready())) return;
    setError('');
    setBusy(true);
    try {
      const attempt = await safeCall(
        () => signUp.attemptEmailAddressVerification({ code: code.trim() }),
        'Verification failed'
      );
      if (attempt.status === 'complete') {
        await safeCall(() => setActiveUp({ session: attempt.createdSessionId }), 'Could not activate session');
        return;
      }
      setError('Verification incomplete. Try again or request a new code.');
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
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Garage sign in</Text>
          <Text style={styles.sub}>
            Sign in so your garage data syncs securely. Offline work still saves on this phone.
          </Text>

          <ErrorBanner message={error} />
          {/* Required container for legacy bot protection on web; harmless on native. */}
          <View nativeID="clerk-captcha" />

          {resetMode ? (
            <>
              <Text style={styles.cardTitle}>Reset password</Text>
              <Text style={styles.sub}>
                {codeSent
                  ? `We emailed a reset code to ${email.trim()}.`
                  : 'Enter your email, tap Send code, then set a new password.'}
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
                <AppButton title="Send reset code" onPress={handleSendResetCode} loading={resetBusy} />
              ) : (
                <>
                  <TextField
                    label="Reset code"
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
                  <AppButton title="Set new password" onPress={handleResetPassword} loading={resetBusy} />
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
                hint={`We emailed a code to ${email.trim()}.`}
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
              {verifySent && (
                <View style={styles.verifyBox}>
                  <Text style={styles.sub}>
                    We emailed a verification code to {email.trim() || 'you'}.
                  </Text>
                  <TextField
                    label="Email code"
                    value={verifyCode}
                    onChangeText={setVerifyCode}
                    keyboardType="number-pad"
                    placeholder="123456"
                  />
                  <AppButton title="Verify sign-in" onPress={handleVerifySignIn} loading={verifyBusy} />
                </View>
              )}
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
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: theme.colors.background },
  container: { padding: theme.spacing.md, backgroundColor: theme.colors.background },
  title: { fontSize: theme.fontSize.xxl, fontWeight: '800', color: theme.colors.text },
  sub: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginTop: 4, marginBottom: theme.spacing.md },
  switchBtn: { marginTop: theme.spacing.sm },
  cardTitle: { fontSize: theme.fontSize.xl, fontWeight: '800', color: theme.colors.text, marginBottom: theme.spacing.xs },
  verifyBox: { marginTop: theme.spacing.md },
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
