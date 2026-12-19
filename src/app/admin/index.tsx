import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ScreenScroll } from '@/components/screen-scroll';
import { AppTextInput } from '@/components/ui/app-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { AdminAccessPanel } from '@/components/admin/access-panel';
import { AdminActivityPanel } from '@/components/admin/activity-panel';
import { useAuthStore } from '@/store/auth-store';
import { MonoLabel, OrraPanel, PillRow, gradientStyle, type Tone } from '@/components/orra/orra';
import { usePanelColor } from '@/hooks/use-panel-color';
import { Spacing } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin-guard';
import { useTheme } from '@/hooks/use-theme';
import { fetchAdminUsers, type AdminUserRow } from '@/lib/api/admin';

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const short = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' }) : '—');

/** Admin panel, user list: who signed up, whether they finished the questionnaire, and whether their plans exist. */
export default function AdminUsersScreen() {
  const theme = useTheme();
  const panel = usePanelColor();
  const guard = useAdminGuard();
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const logout = useAuthStore((st) => st.logout);
  const signOut = useCallback(() => {
    logout().then(() => router.replace('/admin/login' as never));
  }, [logout]);

  const load = useCallback(() => {
    fetchAdminUsers()
      .then((r) => {
        setError(null);
        setRows(r);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Impossibile caricare gli utenti'));
  }, []);

  useEffect(() => {
    if (guard === 'allowed') load();
  }, [guard, load]);

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    if (!rows) return [];
    return q ? rows.filter((r) => normalize(`${r.name ?? ''} ${r.email ?? ''}`).includes(q)) : rows;
  }, [rows, query]);

  if (guard === 'checking') return null;
  if (guard === 'denied') {
    return (
      <ScreenScroll>
        <ThemedText type="title">Area riservata</ThemedText>
        <ThemedText themeColor="textSecondary">Questo account non è abilitato alla console. Chiedi l’accesso a un amministratore.</ThemedText>
        <PrimaryButton label="Esci" onPress={signOut} />
        <PrimaryButton label="Vai all'app FitLab" variant="outline" onPress={() => router.replace('/')} />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <MonoLabel>Console FitLab</MonoLabel>
          <ThemedText style={styles.title}>
            Utenti <ThemedText style={[styles.title, { color: theme.textTertiary }]}>e attività</ThemedText>
          </ThemedText>
        </View>
        <RoundButton icon="sparkle" label="Laboratorio di test" onPress={() => router.push('/admin/lab' as never)} />
        <RoundButton
          icon="refresh"
          label="Aggiorna"
          onPress={() => {
            load();
            setRefreshKey((k) => k + 1);
          }}
        />
        <RoundButton icon="logout" label="Esci dalla console" onPress={signOut} />
      </View>

      {guard === 'allowed' ? <AdminActivityPanel refreshKey={refreshKey} /> : null}

      <OrraPanel title="Tutti gli account" subtitle={rows ? `${rows.length} utenti${query ? ` · ${visible.length} trovati` : ''}` : 'Caricamento…'}>
        <View style={[styles.search, { backgroundColor: theme.backgroundElement }]}>
          <Icon name="search" size={16} color={theme.textTertiary} />
          <AppTextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Cerca per nome o email"
            placeholderTextColor={theme.textTertiary}
            style={[styles.searchInput, { color: theme.text }]}
          />
        </View>

        {error ? (
          <ThemedText type="small" style={{ color: theme.danger, paddingHorizontal: 4 }}>
            {error.includes('not authorized') ? 'Account non abilitato.' : error}
          </ThemedText>
        ) : null}

        {visible.map((r) => {
          const name = r.name?.trim();
          return (
            <PillRow
              key={r.user_id}
              onPress={() => router.push({ pathname: '/admin/user' as never, params: { id: r.user_id } })}
              leading={
                <View style={[styles.avatar, { backgroundColor: panel }]}>
                  <ThemedText style={styles.avatarText}>{(name || r.email || '?').charAt(0).toUpperCase()}</ThemedText>
                </View>
              }
              title={name || 'Senza nome'}
              subtitle={r.email ?? '—'}
              trailing={<Icon name="chevronRight" size={14} color={theme.textTertiary} />}>
              <View style={styles.tags}>
                <Tag label={r.has_answers ? `Questionario v${r.questionnaire_version}` : 'Questionario'} on={r.has_answers} />
                <Tag label={r.diet_months ? `Dieta ${r.diet_months}m` : 'Dieta'} on={Boolean(r.diet_months)} tone="eat" />
                <Tag label={r.training_months ? `Allen. ${r.training_months}m` : 'Allen.'} on={Boolean(r.training_months)} tone="burn" />
              </View>
              <View style={styles.meta}>
                <MonoLabel style={styles.metaText} numberOfLines={1}>
                  {`Iscr. ${short(r.created_at)} · Acc. ${short(r.last_sign_in_at)} · ${r.latest_weight_kg != null ? `${r.latest_weight_kg} kg` : '— kg'}`}
                </MonoLabel>
              </View>
            </PillRow>
          );
        })}
        {rows && visible.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={{ paddingHorizontal: 4 }}>
            Nessun utente trovato.
          </ThemedText>
        ) : null}
      </OrraPanel>

      <AdminAccessPanel />
    </ScreenScroll>
  );
}

/** A status capsule on a user row: filled with the card gradient when the thing exists, a grey outline when not. */
function Tag({ label, on, tone }: { label: string; on: boolean; tone?: Tone }) {
  const theme = useTheme();
  const panel = usePanelColor();
  const fill = on ? (tone ? gradientStyle(tone) : { backgroundColor: panel }) : { borderWidth: 1, borderColor: theme.textTertiary, borderStyle: 'dashed' as const };
  return (
    <View style={[styles.tag, fill]}>
      <ThemedText style={[styles.tagText, { color: on ? '#FFFFFF' : theme.textTertiary }]} numberOfLines={1}>
        {label}
      </ThemedText>
    </View>
  );
}

/** Round icon-only header button, dark like the orra panels. */
function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const panel = usePanelColor();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { backgroundColor: panel, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={18} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '500', letterSpacing: -0.8 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 14, height: 42 },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 0, borderWidth: 0 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 15, lineHeight: 18, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, marginLeft: 48 },
  tag: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden' },
  tagText: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2, marginTop: 8, marginLeft: 48 },
  metaText: { fontSize: 9 },
});
