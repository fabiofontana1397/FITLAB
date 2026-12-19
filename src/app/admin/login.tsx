import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, type TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { AuthShell } from '@/components/auth/auth-shell';
import { ThemedText } from '@/components/themed-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { hapticError, hapticSuccess } from '@/lib/haptics';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/store/auth-store';

/**
 * Console sign-in: email and password only. No sign-up and no Apple/Google: console accounts are created by an admin
 * from the console itself (Accessi → invite), never from here.
 */
export default function AdminLoginScreen() {
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const canSubmit = !!email && !!password && !isSubmitting;

  const handleLogin = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    const { error: loginError } = await login(email.trim(), password);
    setIsSubmitting(false);
    if (loginError) {
      hapticError();
      setError(loginError);
      return;
    }
    hapticSuccess();
    router.replace('/admin' as never);
  };

  const handleForgot = async () => {
    const value = email.trim();
    if (!value) {
      setError('Scrivi prima la tua email, poi tocca di nuovo "Password dimenticata?".');
      return;
    }
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/admin/invito` : undefined;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(value, { redirectTo });
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setError(null);
    setNotice(`Se ${value} ha accesso alla console, riceverai una mail per scegliere una nuova password.`);
  };

  return (
    <AuthShell
      title="Console FitLab"
      subtitle="Accesso riservato. Gli account li crea un amministratore dalla console."
      footer={<PrimaryButton label={isSubmitting ? 'Accesso…' : 'Accedi'} onPress={handleLogin} disabled={!canSubmit} />}>
      <AuthField
        label="Email"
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
        label="Password"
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
      <Pressable onPress={handleForgot} hitSlop={8} accessibilityRole="button" style={styles.forgot}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.textLink}>
          Password dimenticata?
        </ThemedText>
      </Pressable>
      {notice ? (
        <ThemedText type="small" themeColor="textSecondary">
          {notice}
        </ThemedText>
      ) : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  textLink: { textDecorationLine: 'underline' },
  forgot: { alignSelf: 'flex-end', paddingVertical: 4 },
});
