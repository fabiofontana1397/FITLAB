import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ScreenScroll } from '@/components/screen-scroll';
import { AppTextInput } from '@/components/ui/app-text';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/primary-button';
import { AdminActivityPanel } from '@/components/admin/activity-panel';
import { Radius, Spacing } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin-guard';
import { useTheme } from '@/hooks/use-theme';
import { fetchAdminUsers, type AdminUserRow } from '@/lib/api/admin';

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: '2-digit' }) : '—');

/** Admin panel, user list: who signed up, whether they finished the questionnaire, and whether their plans exist. */
export default function AdminUsersScreen() {
  const theme = useTheme();
  const guard = useAdminGuard();
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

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
        <ThemedText themeColor="textSecondary">Questo account non è abilitato al pannello admin.</ThemedText>
        <PrimaryButton label="Torna all'app" variant="outline" onPress={() => router.replace('/')} />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <ThemedText type="caption" themeColor="textTertiary" style={styles.eyebrow}>
            CONSOLE FITLAB
          </ThemedText>
          <ThemedText type="title">Utenti</ThemedText>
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
      </View>

      {guard === 'allowed' ? <AdminActivityPanel refreshKey={refreshKey} /> : null}

      <ThemedText type="smallBold" style={{ marginTop: Spacing.two }}>
        {rows ? `Tutti gli account · ${rows.length}` : 'Caricamento…'}
      </ThemedText>

      <AppTextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Cerca per nome o email"
        placeholderTextColor={theme.textTertiary}
        style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.boxEdge }]}
      />

      {error ? (
        <ThemedText style={{ color: theme.danger }}>
          {error.includes('not authorized') ? 'Account non abilitato.' : error} 
        </ThemedText>
      ) : null}

      <View style={{ gap: Spacing.two }}>
        {visible.map((r) => (
          <Pressable key={r.user_id} onPress={() => router.push({ pathname: '/admin/user' as never, params: { id: r.user_id } })} accessibilityRole="button">
            <FlatCard radius={Radius.medium} style={styles.row}>
              <View style={styles.rowHead}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {r.name?.trim() || 'Senza nome'}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                    {r.email ?? '—'}
                  </ThemedText>
                </View>
                <Icon name="chevronRight" size={16} color={theme.textTertiary} />
              </View>
              <View style={styles.grid}>
                <Cell label="Iscritto" value={day(r.created_at)} />
                <Cell label="Ultimo accesso" value={day(r.last_sign_in_at)} />
                <Cell label="Questionario" value={r.has_answers ? `v${r.questionnaire_version}` : 'non fatto'} warn={!r.has_answers} />
                <Cell label="Dieta" value={r.diet_months ? `${r.diet_months} mesi` : 'assente'} warn={!r.diet_months} />
                <Cell label="Allenamento" value={r.training_months ? `${r.training_months} mesi` : 'assente'} warn={!r.training_months} />
                <Cell label="Peso · check-in" value={`${r.latest_weight_kg != null ? `${r.latest_weight_kg} kg` : '—'} · ${r.checkins}`} />
              </View>
            </FlatCard>
          </Pressable>
        ))}
        {rows && visible.length === 0 ? <ThemedText themeColor="textSecondary">Nessun utente trovato.</ThemedText> : null}
      </View>
    </ScreenScroll>
  );
}

function Cell({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.cell}>
      <ThemedText type="caption" themeColor="textTertiary" numberOfLines={1} style={styles.cellLabel}>
        {label}
      </ThemedText>
      <ThemedText type="caption" numberOfLines={1} style={[styles.cellValue, warn ? { color: theme.textTertiary } : null]}>
        {value}
      </ThemedText>
    </View>
  );
}

/** Round icon-only header button: two of them fit beside the title on an iPhone, where labelled buttons wrapped. */
function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={20} color={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  eyebrow: { letterSpacing: 0.8, fontWeight: '700' },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  search: { borderWidth: 1, borderRadius: Radius.medium, paddingHorizontal: Spacing.three, paddingVertical: 10, fontSize: 16 },
  row: { padding: Spacing.three, gap: Spacing.two },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  // Three columns on any width: six cells read as two tidy rows on an iPhone instead of a ragged wrap.
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.two },
  cell: { width: '33.333%', paddingRight: Spacing.two },
  cellLabel: { fontSize: 11, lineHeight: 14 },
  cellValue: { fontWeight: '600' },
});
