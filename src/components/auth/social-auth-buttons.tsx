import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GoogleButton, OrEmailDivider, SOCIAL_BUTTON_HEIGHT } from '@/components/auth/social-button';
import { ThemedText } from '@/components/themed-text';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { appleAvailable, googleConfigured, signInWithApple, signInWithGoogle, type SocialResult } from '@/lib/auth/social';
import { hapticError, hapticSuccess } from '@/lib/haptics';
import { useUserStore } from '@/store/user-store';

const BUTTON_HEIGHT = SOCIAL_BUTTON_HEIGHT;

/**
 * "Accedi con Apple" (iOS, Apple's own button as the HIG require) and "Accedi con Google" (FitLab's pill with the
 * Google G, as Google's branding guidelines allow), so the two read as one pair.
 * Shown on Welcome and Login. A new account goes through the same gate as an email sign-up: consents first,
 * then the questionnaire.
 */
export function SocialAuthButtons({ mode = 'continue' }: { mode?: 'continue' | 'signIn' }) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const updateProfile = useUserStore((s) => s.updateProfile);
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    appleAvailable().then(setApple);
  }, []);

  if (!apple && !googleConfigured) return null;

  const run = async (fn: () => Promise<SocialResult>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (res.status === 'cancelled') return;
    if (res.status === 'error') {
      hapticError();
      setError(res.message);
      return;
    }
    hapticSuccess();
    if (res.name) updateProfile({ name: res.name });
    router.replace('/');
  };

  return (
    <View style={styles.wrap}>
      {apple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={mode === 'signIn' ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN : AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={BUTTON_HEIGHT / 2}
          style={styles.button}
          onPress={() => run(signInWithApple)}
        />
      ) : null}
      {googleConfigured ? <GoogleButton signIn={mode === 'signIn'} busy={busy} onPress={() => run(signInWithGoogle)} /> : null}
      {error ? (
        <ThemedText type="small" style={[styles.error, { color: theme.danger }]}>
          {error}
        </ThemedText>
      ) : null}
      <OrEmailDivider />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, alignSelf: 'stretch' },
  button: { width: '100%', height: BUTTON_HEIGHT },
  error: { textAlign: 'center' },
});
