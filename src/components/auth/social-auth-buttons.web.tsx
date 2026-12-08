import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppleButton, GoogleButton, OrEmailDivider } from '@/components/auth/social-button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { appleAvailable, googleConfigured, signInWithApple, signInWithGoogle, type SocialResult } from '@/lib/auth/social';

/** Web: the same two pills as on the phone, starting Supabase's OAuth redirect to Apple or Google (see lib/auth/social.web.ts). */
export function SocialAuthButtons({ mode = 'continue' }: { mode?: 'continue' | 'signIn' }) {
  const theme = useTheme();
  const [apple, setApple] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    appleAvailable().then(setApple);
  }, []);

  if (!apple && !googleConfigured) return null;

  const run = async (fn: () => Promise<SocialResult>) => {
    setError(null);
    const res = await fn();
    if (res.status === 'error') setError(res.message);
  };

  return (
    <View style={styles.wrap}>
      {apple ? <AppleButton signIn={mode === 'signIn'} onPress={() => run(signInWithApple)} /> : null}
      {googleConfigured ? <GoogleButton signIn={mode === 'signIn'} onPress={() => run(signInWithGoogle)} /> : null}
      {error ? (
        <ThemedText type="small" style={{ color: theme.danger, textAlign: 'center' }}>
          {error}
        </ThemedText>
      ) : null}
      <OrEmailDivider />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, alignSelf: 'stretch' },
});
