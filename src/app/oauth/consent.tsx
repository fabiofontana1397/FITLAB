import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, View } from 'react-native';

import { AuthShell } from '@/components/auth/auth-shell';
import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useTheme } from '@/hooks/use-theme';
import { hapticSuccess } from '@/lib/haptics';
import { clearPendingAuthorization, setPendingAuthorization } from '@/lib/oauth/pending-authorization';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/store/auth-store';

/** What a connected AI app can read: the FitLab MCP server's tools, all read-only. */
const READS: { icon: IconName; label: string }[] = [
  { icon: 'calendar', label: 'Piano alimentare e piano di allenamento' },
  { icon: 'flameLine', label: 'Pasti tracciati, calorie e macro' },
  { icon: 'checkCircleLine', label: 'Peso, misure e allenamenti svolti' },
];

type Details = { clientName: string; clientUri: string | null; redirectUri: string; email: string };

function go(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.assign(url);
  else Linking.openURL(url);
}

/**
 * "Collega FitLab": the page Supabase Auth sends a person to when an AI app (ChatGPT, Claude, Gemini…) asks to read
 * their FitLab data through the MCP server. Signs them in if needed, shows which app is asking and what it will be able
 * to read (only read, nothing is changed), then approves or denies and hands them back to the AI app.
 */
export default function OAuthConsentScreen() {
  const theme = useTheme();
  const { authorization_id: rawId } = useLocalSearchParams<{ authorization_id?: string }>();
  const authorizationId = typeof rawId === 'string' ? rawId : null;
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'approve' | 'deny' | null>(null);

  // Signed in and back on this page: the id is in the URL now, so nothing needs to bring the person here again.
  useEffect(() => {
    if (isAuthenticated) clearPendingAuthorization();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!authorizationId || !isAuthenticated) return;
    let cancelled = false;
    supabase.auth.oauth.getAuthorizationDetails(authorizationId).then(({ data, error: err }) => {
      if (cancelled) return;
      if (err || !data) {
        setError('Questa richiesta di collegamento non è più valida. Riprova dall’app di intelligenza artificiale.');
        return;
      }
      // Already approved before: straight back to the AI app.
      if (!('authorization_id' in data)) {
        clearPendingAuthorization();
        go(data.redirect_url);
        return;
      }
      setDetails({ clientName: data.client.name || 'Un’app esterna', clientUri: data.client.uri || null, redirectUri: data.redirect_uri, email: data.user.email });
    });
    return () => {
      cancelled = true;
    };
  }, [authorizationId, isAuthenticated]);

  const decide = async (approve: boolean) => {
    if (!authorizationId) return;
    setBusy(approve ? 'approve' : 'deny');
    const { data, error: err } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
    clearPendingAuthorization();
    if (err || !data) {
      setBusy(null);
      setError('Non sono riuscito a completare il collegamento. Riprova.');
      return;
    }
    if (approve) hapticSuccess();
    go(data.redirect_url);
  };

  if (!authorizationId) {
    return <AuthShell title="Link non valido" subtitle="Avvia il collegamento a FitLab dall’app di intelligenza artificiale che vuoi usare." icon="alert" />;
  }

  if (!isAuthenticated) {
    return (
      <AuthShell
        title="Collega FitLab"
        subtitle="Accedi al tuo account FitLab per collegarlo all’app di intelligenza artificiale."
        footer={
          <PrimaryButton
            label="Accedi a FitLab"
            onPress={() => {
              setPendingAuthorization(authorizationId);
              router.push('/login');
            }}
          />
        }
      />
    );
  }

  if (error) return <AuthShell title="Collegamento non riuscito" subtitle={error} icon="alert" />;

  if (!details) {
    return (
      <AuthShell title="Collega FitLab">
        <ActivityIndicator color={theme.accent} style={styles.loader} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={`Collega ${details.clientName}`}
      subtitle={`${details.clientName} chiede di leggere i tuoi dati FitLab per rispondere alle tue domande.`}
      footer={
        <>
          <PrimaryButton label={busy === 'approve' ? 'Collegamento…' : 'Consenti'} onPress={() => decide(true)} disabled={busy != null} />
          <PrimaryButton label="Non consentire" variant="ghost" onPress={() => decide(false)} disabled={busy != null} />
        </>
      }>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText style={styles.cardTitle}>Potrà leggere</ThemedText>
        {READS.map((r) => (
          <View key={r.label} style={styles.row}>
            <Icon name={r.icon} size={18} color={theme.text} strokeWidth={1.5} />
            <ThemedText style={styles.rowText}>{r.label}</ThemedText>
          </View>
        ))}
        <View style={styles.row}>
          <Icon name="close" size={18} color={theme.text} strokeWidth={1.5} />
          <ThemedText style={styles.rowText}>Non potrà modificare nulla nel tuo account</ThemedText>
        </View>
      </View>

      <ThemedText style={styles.meta} themeColor="textSecondary">
        {`Account: ${details.email}`}
        {'\n'}
        {`Verrai rimandato a: ${hostOf(details.redirectUri)}`}
      </ThemedText>
    </AuthShell>
  );
}

function hostOf(uri: string): string {
  try {
    return new URL(uri).host;
  } catch {
    return uri;
  }
}

const styles = StyleSheet.create({
  loader: { marginTop: 40 },
  card: { borderRadius: 20, borderCurve: 'continuous', padding: 18, gap: 14 },
  cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { flex: 1, fontSize: 15, lineHeight: 20 },
  meta: { marginTop: 16, fontSize: 13, lineHeight: 19 },
});
