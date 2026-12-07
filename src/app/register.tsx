import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, type TextInput, type TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { AuthShell } from '@/components/auth/auth-shell';
import { ThemedText } from '@/components/themed-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useTheme } from '@/hooks/use-theme';
import { hapticError, hapticSuccess } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { goBackOr } from '@/lib/navigation/go-back';
import { useAuthStore } from '@/store/auth-store';

/**
 * Sign-up: email and password only. The name is not asked here: Apple sign-in brings it, and for everyone else it is
 * the questionnaire's first question.
 */
export default function RegisterScreen() {
  const theme = useTheme();
  const t = useT();
  const register = useAuthStore((s) => s.register);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  // Same as Supabase Auth's minimum_password_length (8, see supabase/config.toml).
  const passwordOk = password.length >= 8;
  const canSubmit = email.includes('@') && passwordOk && !isSubmitting;

  const handleRegister = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    const { error: registerError, needsEmailConfirmation: pending } = await register('', email.trim(), password);
    setIsSubmitting(false);
    if (registerError) {
      hapticError();
      setError(registerError);
      return;
    }
    hapticSuccess();
    if (pending) {
      setNeedsEmailConfirmation(true);
      return;
    }
    router.replace('/onboarding');
  };

  if (needsEmailConfirmation) {
    return (
      <AuthShell
        icon="mail"
        title={t('register.confirmTitle')}
        subtitle={t('register.confirmBody', { email: email.trim() })}
        footer={<PrimaryButton label={t('register.backToLogin')} onPress={() => router.replace('/login')} />}
      />
    );
  }

  const link = (label: string, doc: 'terms' | 'privacy') => (
    <ThemedText type="caption" style={[styles.link, { color: theme.text }]} onPress={() => router.push({ pathname: '/legal', params: { doc } })}>
      {label}
    </ThemedText>
  );

  return (
    <AuthShell
      title={t('register.title')}
      subtitle={t('register.subtitle')}
      onBack={() => goBackOr('/welcome')}
      footer={
        <>
          <PrimaryButton label={t(isSubmitting ? 'register.submitting' : 'register.submit')} onPress={handleRegister} disabled={!canSubmit} />
          <Pressable onPress={() => router.replace('/login')} hitSlop={8} accessibilityRole="button" style={styles.switchRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('welcome.haveAccount')}{' '}
            </ThemedText>
            <ThemedText type="smallBold" style={[styles.textLink, { color: theme.text }]}>
              {t('welcome.signIn')}
            </ThemedText>
          </Pressable>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.legal}>
            {t('register.legalPrefix')}
            {link(t('register.terms'), 'terms')}
            {t('register.legalAnd')}
            {link(t('register.privacy'), 'privacy')}
            {t('register.legalSuffix')}
          </ThemedText>
        </>
      }>
      <AuthField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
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
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleRegister}
        check={{ label: t('register.passwordRule'), met: passwordOk }}
        error={error}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  // Text links are ink, underlined: orange is kept for buttons only.
  textLink: { textDecorationLine: 'underline' },
  legal: { textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
  switchRow: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', paddingVertical: 8 },
});
