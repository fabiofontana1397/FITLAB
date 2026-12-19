import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { type TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { AuthShell } from '@/components/auth/auth-shell';
import { ThemedText } from '@/components/themed-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/store/auth-store';

/**
 * Landing page of a console invite (and of a console password reset). The email link brings a session in the URL
 * hash; use-handle-auth-redirect turns it into a live session and sends the person here to choose their password.
 */
export default function AdminInviteScreen() {
  const updatePassword = useAuthStore((s) => s.updatePassword);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    // The hash is turned into a session a moment after load: check now and once more after that.
    const check = () => supabase.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
    check();
    const timer = setTimeout(check, 1500);
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setHasSession(Boolean(session)));
    return () => {
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  const canSubmit = password.length >= 8 && password === confirm && !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    const { error: updateError } = await updatePassword(password);
    setIsSubmitting(false);
    if (updateError) {
      setError(updateError);
      return;
    }
    router.replace('/admin' as never);
  };

  if (hasSession === false) {
    return (
      <AuthShell
        title="Link non valido"
        subtitle="Il link è scaduto o è già stato usato. Chiedi a un amministratore di inviarti un nuovo invito."
        footer={<PrimaryButton label="Vai all'accesso" onPress={() => router.replace('/admin/login' as never)} />}>
        <ThemedText type="small" themeColor="textSecondary">
          Se hai già scelto la password, accedi con email e password.
        </ThemedText>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Benvenuto nella console"
      subtitle="Scegli la password che userai per accedere alla console FitLab."
      footer={<PrimaryButton label={isSubmitting ? 'Salvataggio…' : 'Salva e entra'} onPress={handleSubmit} disabled={!canSubmit} />}>
      <AuthField
        label="Password"
        secure
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          setError(null);
        }}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        error={password.length > 0 && password.length < 8 ? 'Almeno 8 caratteri.' : null}
      />
      <AuthField
        ref={confirmRef}
        label="Ripeti la password"
        secure
        value={confirm}
        onChangeText={(t) => {
          setConfirm(t);
          setError(null);
        }}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        error={error ?? (confirm.length > 0 && password !== confirm ? 'Le password non coincidono.' : null)}
      />
    </AuthShell>
  );
}
