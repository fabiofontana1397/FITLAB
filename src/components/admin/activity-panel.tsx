import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FlatCard } from '@/components/ui/flat-card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchAdminEvents, fetchAdminStats, markAdminEventsRead, type AdminEvent, type AdminStats } from '@/lib/api/admin';

const when = (iso: string) =>
  new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

const PAGE = 8;

/** Admin console: headline numbers and the log of sign-ups and account deletions. */
export function AdminActivityPanel({ refreshKey }: { refreshKey: number }) {
  const theme = useTheme();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [events, setEvents] = useState<AdminEvent[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'signup' | 'deletion'>('all');
  const [shown, setShown] = useState(PAGE);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([fetchAdminStats(), fetchAdminEvents(200)])
      .then(([s, e]) => {
        setError(null);
        setStats(s);
        setEvents(e);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Impossibile caricare l’attività'));
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const markRead = () => {
    markAdminEventsRead().then(load).catch(() => undefined);
  };

  const list = (events ?? []).filter((e) => filter === 'all' || e.kind === filter);

  if (error) {
    return (
      <ThemedText type="small" style={{ color: theme.danger }}>
        {error.includes('admin_') ? 'Attività non disponibile: manca la migrazione 0032.' : error}
      </ThemedText>
    );
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <View style={styles.stats}>
        <Stat label="Utenti" value={stats?.total_users} />
        <Stat label="Attivi 7 gg" value={stats?.active_7d} />
        <Stat label="Nuovi 7 gg" value={stats?.signups_7d} tone="success" />
        <Stat label="Nuovi 30 gg" value={stats?.signups_30d} />
        <Stat label="Cancellati 30 gg" value={stats?.deletions_30d} tone="danger" />
        <Stat label="Cancellati tot." value={stats?.deletions_total} />
      </View>

      <FlatCard radius={Radius.medium} style={{ padding: Spacing.three, gap: Spacing.two }}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <ThemedText type="caption" themeColor="textTertiary" style={styles.eyebrow}>
              ATTIVITÀ
            </ThemedText>
            <ThemedText type="smallBold">
              {stats?.unread ? `${stats.unread} novità da leggere` : 'Iscrizioni e cancellazioni'}
            </ThemedText>
          </View>
          {stats?.unread ? (
            <Pressable onPress={markRead} accessibilityRole="button" hitSlop={8}>
              <ThemedText type="caption" style={{ color: theme.accent, fontWeight: '700' }}>
                Segna letto
              </ThemedText>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filters}>
          {(
            [
              ['all', 'Tutto'],
              ['signup', 'Iscrizioni'],
              ['deletion', 'Cancellazioni'],
            ] as const
          ).map(([id, label]) => {
            const active = filter === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  setFilter(id);
                  setShown(PAGE);
                }}
                accessibilityRole="button"
                style={[styles.chip, { backgroundColor: active ? theme.text : theme.backgroundElement }]}>
                <ThemedText type="caption" style={{ color: active ? theme.background : theme.textSecondary, fontWeight: '600' }}>
                  {label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {list.slice(0, shown).map((e) => (
          <EventRow key={e.id} event={e} />
        ))}
        {events && list.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Nessun evento.
          </ThemedText>
        ) : null}
        {list.length > shown ? (
          <Pressable onPress={() => setShown((n) => n + PAGE * 2)} accessibilityRole="button" hitSlop={8}>
            <ThemedText type="small" themeColor="textSecondary" style={{ fontWeight: '600' }}>
              Mostra altri ({list.length - shown})
            </ThemedText>
          </Pressable>
        ) : null}
      </FlatCard>
    </View>
  );
}

function EventRow({ event }: { event: AdminEvent }) {
  const theme = useTheme();
  const signup = event.kind === 'signup';
  const who = event.name?.trim() || event.email || 'Utente';
  const d = event.details;
  const sub = signup
    ? [event.name ? event.email : null, d.provider && d.provider !== 'email' ? `con ${d.provider === 'apple' ? 'Apple' : d.provider === 'google' ? 'Google' : d.provider}` : null]
    : [event.name ? event.email : null, d.days_active != null ? `dopo ${d.days_active} gg` : null];
  const channels = d.backfill
    ? null
    : [event.push_sent_at ? 'push ✓' : null, event.email_sent_at ? 'mail ✓' : null].filter(Boolean).join(' · ') || (event.notify_error ? 'notifica non inviata' : 'in invio…');

  const content = (
    <View style={[styles.event, { borderTopColor: theme.backgroundElement }]}>
      <View style={[styles.dot, { backgroundColor: event.read_at ? 'transparent' : signup ? theme.success : theme.danger }]} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={styles.eventTop}>
          <ThemedText type="smallBold" numberOfLines={1} style={{ flexShrink: 1 }}>
            {who}
          </ThemedText>
          <ThemedText type="caption" themeColor="textTertiary" style={styles.time}>
            {when(event.created_at)}
          </ThemedText>
        </View>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
          {signup ? 'Si è iscritto' : 'Ha eliminato l’account'}
          {sub.filter(Boolean).length ? ` · ${sub.filter(Boolean).join(' · ')}` : ''}
        </ThemedText>
        {channels ? (
          <ThemedText type="caption" themeColor="textTertiary" style={{ fontSize: 11, lineHeight: 14 }}>
            {channels}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );

  return event.user_exists ? (
    <Pressable onPress={() => router.push({ pathname: '/admin/user' as never, params: { id: event.user_id } })} accessibilityRole="button">
      {content}
    </Pressable>
  ) : (
    content
  );
}

function Stat({ label, value, tone }: { label: string; value: number | undefined; tone?: 'success' | 'danger' }) {
  const theme = useTheme();
  const color = tone === 'success' && value ? theme.success : tone === 'danger' && value ? theme.danger : theme.text;
  return (
    <FlatCard radius={Radius.medium} style={styles.stat}>
      <ThemedText type="caption" themeColor="textTertiary" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
        {label}
      </ThemedText>
      <ThemedText type="subtitle" style={{ color, fontSize: 22, lineHeight: 26 }}>
        {value ?? '—'}
      </ThemedText>
    </FlatCard>
  );
}

const styles = StyleSheet.create({
  // Six figures in a 3×2 grid: even rows on an iPhone instead of 3 + 2.
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  stat: { flexGrow: 1, flexBasis: '30%', paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  eyebrow: { letterSpacing: 0.8, fontWeight: '700' },
  filters: { flexDirection: 'row', gap: Spacing.one },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999 },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  eventTop: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two, justifyContent: 'space-between' },
  time: { fontSize: 12, flexShrink: 0 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
});
