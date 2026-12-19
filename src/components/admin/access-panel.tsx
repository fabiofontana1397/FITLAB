import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { MonoLabel, OrraPanel, PillRow, gradientStyle } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { AppTextInput } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { usePanelColor } from '@/hooks/use-panel-color';
import { useTheme } from '@/hooks/use-theme';
import { fetchConsoleAdmins, grantConsoleAccess, revokeConsoleAccess, type ConsoleAdmin } from '@/lib/api/admin';

const short = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' }) : null);

/** Who can open the console: the list, "give access" by email (existing account or invite) and remove. */
export function AdminAccessPanel() {
  const theme = useTheme();
  const panel = usePanelColor();
  const [admins, setAdmins] = useState<ConsoleAdmin[] | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchConsoleAdmins()
      .then(setAdmins)
      .catch((e) => setMessage({ text: e instanceof Error && e.message.includes('admin_list_admins') ? 'Accessi non disponibili: manca la migrazione 0033.' : 'Impossibile caricare gli accessi.', ok: false }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const grant = async () => {
    const value = email.trim();
    if (!value || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const status = await grantConsoleAccess(value);
      setMessage({
        ok: true,
        text:
          status === 'invited'
            ? `Invito inviato a ${value}: con il link della mail sceglie la password ed entra nella console.`
            : status === 'already'
              ? `${value} ha già accesso alla console.`
              : `Fatto: ${value} ora entra nella console con il suo account FitLab.`,
      });
      setEmail('');
      load();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Accesso non dato.' });
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (a: ConsoleAdmin) => {
    if (confirming !== a.user_id) {
      setConfirming(a.user_id);
      return;
    }
    setConfirming(null);
    try {
      await revokeConsoleAccess(a.user_id);
      setMessage({ ok: true, text: `${a.email ?? 'Utente'} non ha più accesso alla console.` });
      load();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Accesso non tolto.' });
    }
  };

  return (
    <OrraPanel title="Accessi alla console" subtitle={admins ? `${admins.length} ${admins.length === 1 ? 'persona' : 'persone'}` : 'Caricamento…'}>
      {(admins ?? []).map((a) => {
        const label = a.name?.trim() || a.email || 'Utente';
        const pending = !a.last_sign_in_at;
        return (
          <PillRow
            key={a.user_id}
            leading={
              <View style={[styles.avatar, a.is_self ? gradientStyle('burn') : { backgroundColor: panel }]}>
                <ThemedText style={styles.avatarText}>{label.charAt(0).toUpperCase()}</ThemedText>
              </View>
            }
            title={
              <View style={styles.titleRow}>
                <ThemedText style={styles.rowTitle} numberOfLines={1}>
                  {label}
                </ThemedText>
                {a.is_self ? <MonoLabel style={{ fontSize: 9 }}>Tu</MonoLabel> : null}
              </View>
            }
            subtitle={
              <MonoLabel style={{ fontSize: 9 }} numberOfLines={1}>
                {pending ? 'Invito in attesa' : `Ultimo accesso ${short(a.last_sign_in_at)}`}
              </MonoLabel>
            }
            trailing={
              a.is_self ? null : (
                <Pressable
                  onPress={() => revoke(a)}
                  accessibilityRole="button"
                  accessibilityLabel={`Togli l'accesso a ${label}`}
                  hitSlop={8}
                  style={[styles.revoke, confirming === a.user_id ? { backgroundColor: theme.danger } : { borderWidth: 1, borderColor: theme.textTertiary }]}>
                  {confirming === a.user_id ? (
                    <ThemedText style={styles.revokeText}>Togli</ThemedText>
                  ) : (
                    <Icon name="close" size={12} color={theme.textSecondary} />
                  )}
                </Pressable>
              )
            }
          />
        );
      })}

      <View style={[styles.addRow, { backgroundColor: theme.backgroundElement }]}>
        <Icon name="mail" size={16} color={theme.textTertiary} />
        <AppTextInput
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setMessage(null);
          }}
          placeholder="Email della persona"
          placeholderTextColor={theme.textTertiary}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="off"
          returnKeyType="send"
          onSubmitEditing={grant}
          style={[styles.input, { color: theme.text }]}
        />
        <Pressable
          onPress={grant}
          disabled={!email.trim() || busy}
          accessibilityRole="button"
          accessibilityLabel="Dai accesso"
          style={[styles.addBtn, gradientStyle('burn'), (!email.trim() || busy) && { opacity: 0.5 }]}>
          {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <ThemedText style={styles.addText}>Dai accesso</ThemedText>}
        </Pressable>
      </View>

      <ThemedText style={[styles.help, message && !message.ok ? { color: theme.danger } : null]} themeColor="textSecondary">
        {message?.text ?? 'Se la persona non ha un account FitLab le arriva una mail di invito per scegliere la password.'}
      </ThemedText>
    </OrraPanel>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: '#FFFFFF', fontSize: 15, lineHeight: 18, fontWeight: '600' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  rowTitle: { fontSize: 15, lineHeight: 19, fontWeight: '600', flexShrink: 1 },
  revoke: { minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  revokeText: { color: '#FFFFFF', fontSize: 12, lineHeight: 15, fontWeight: '600' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingLeft: 14, paddingRight: 5, height: 48 },
  input: { flex: 1, fontSize: 16, paddingVertical: 0, borderWidth: 0, minWidth: 0 },
  addBtn: { height: 38, borderRadius: 999, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  addText: { color: '#FFFFFF', fontSize: 13, lineHeight: 16, fontWeight: '600' },
  help: { fontSize: 12, lineHeight: 16, paddingHorizontal: 4 },
});
