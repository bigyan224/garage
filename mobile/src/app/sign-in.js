import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useSignIn, useSignUp } from '@clerk/expo/legacy';
import { router } from 'expo-router';
import AppButton from '../components/AppButton';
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
  const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();
  const { isLoaded: signUpLoaded, signUp, setActive: setActiveUp } = useSignUp();

  const [mode, setMode] = useState('sign-in'); // 'sign-in' | 'sign-up'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loaded = signInLoaded && signUpLoaded;

  async function handleSignIn() {
    if (!loaded) return;
    setError('');
    setBusy(true);
    try {
      const attempt = await signIn.create({ identifier: email.trim(), password });
      if (attempt.status === 'complete') {
        await setActive({ session: attempt.createdSessionId });
        router.back();
      } else {
        setError('Sign-in needs another step. Use "Create account" or check your email.');
      }
    } catch (e) {
      setError(errMsg(e, 'Sign-in failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUpStart() {
    if (!loaded) return;
    setError('');
    setBusy(true);
    try {
      await signUp.create({ emailAddress: email.trim(), password });
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setVerifying(true);
    } catch (e) {
      setError(errMsg(e, 'Sign-up failed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    if (!loaded) return;
    setError('');
    setBusy(true);
    try {
      const attempt = await signUp.attemptEmailAddressVerification({ code: code.trim() });
      if (attempt.status === 'complete') {
        await setActiveUp({ session: attempt.createdSessionId });
        router.back();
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

          {verifying ? (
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
});
