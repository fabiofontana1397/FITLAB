import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, type TextInput, type TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { AuthShell } from '@/components/auth/auth-shell';
import { ThemedText } from '@/components/themed-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';
import { goBackOr } from '@/lib/navigation/go-back';
import { useAppStore } from '@/store/app-store';
import { useAuthStore } from '@/store/auth-store';
import { hapticError, hapticSuccess } from '@/lib/haptics';

/**
 * Sign-in with email and password. Apple and Google are not repeated here: "Continua con Apple / Google" on Welcome
 * already signs an existing account in, so this page stays a plain two-field form.
 */
export default function LoginScreen() {
  const theme = useTheme();
  const t = useT();
  const login = useAuthStore((s) => s.login);
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const canSubmit = !!email && !!password && !isSubmitting;

  const handleLogin = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    const { error: loginError } = await login(email, password);
    setIsSubmitting(false);
    if (loginError) {
      hapticError();
      setError(loginError);
      return;
    }
    hapticSuccess();
    router.replace(hasOnboarded ? '/' : '/onboarding');
  };

  return (
    <AuthShell
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      onBack={() => goBackOr('/welcome')}
      footer={
        <>
          <PrimaryButton label={t(isSubmitting ? 'login.submitting' : 'login.submit')} onPress={handleLogin} disabled={!canSubmit} />
          <Pressable onPress={() => router.replace('/register')} hitSlop={8} accessibilityRole="button" style={styles.switchRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('login.noAccount')}{' '}
            </ThemedText>
            <ThemedText type="smallBold" style={[styles.textLink, { color: theme.text }]}>
              {t('login.createOne')}
            </ThemedText>
          </Pressable>
        </>
      }>
      <AuthField
        label={t('auth.email')}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setError(null);
        }}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <AuthField
        ref={passwordRef}
        label={t('auth.password')}
        secure
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(null);
        }}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleLogin}
        error={error}
      />
      <Pressable onPress={() => router.push('/forgot-password')} hitSlop={8} accessibilityRole="button" style={styles.forgot}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.textLink}>
          {t('login.forgot')}
        </ThemedText>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  // Text links are ink, underlined: orange is kept for buttons only.
  textLink: { textDecorationLine: 'underline' },
  forgot: { alignSelf: 'flex-end', paddingVertical: 4 },
  switchRow: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', paddingVertical: 8 },
});
