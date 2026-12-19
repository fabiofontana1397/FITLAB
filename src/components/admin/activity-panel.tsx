import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkSegmented, DashedBar, GradientCard, MonoLabel, OrraBadge, OrraPanel, PillRow, StatPill, gradientStyle, orraText } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchAdminEvents, fetchAdminStats, markAdminEventsRead, type AdminEvent, type AdminStats } from '@/lib/api/admin';

const when = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

const PAGE = 6;
type Filter = 'all' | 'signup' | 'deletion';

/** Admin console, orra style: the two gradient cards, a row of stat pills, and the log of sign-ups and deletions. */
export function AdminActivityPanel({ refreshKey }: { refreshKey: number }) {
  const theme = useTheme();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [events, setEvents] = useState<AdminEvent[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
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
  const total = stats?.total_users ?? 0;
  const active = stats?.active_7d ?? 0;
  const num = (n: number | undefined) => (n == null ? '—' : String(n));

  if (error) {
    return (
      <ThemedText type="small" style={{ color: theme.danger }}>
        {error.includes('admin_') ? 'Attività non disponibile: manca la migrazione 0032.' : error}
      </ThemedText>
    );
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <View style={styles.cardsRow}>
        <GradientCard tone="eat" style={styles.card}>
          <View style={styles.cardTop}>
            <ThemedText style={orraText.cardTitle}>Utenti</ThemedText>
            <OrraBadge label={stats?.signups_7d ? `+${stats.signups_7d} sett.` : 'totale'} />
          </View>
          <ThemedText style={[orraText.cardFigure, styles.figure]} numberOfLines={1} adjustsFontSizeToFit>
            {num(stats?.total_users)}
          </ThemedText>
          <ThemedText style={orraText.cardSub}>{stats ? `${stats.signups_30d} nuovi in 30 gg` : ' '}</ThemedText>
          <DashedBar progress={total ? Math.min(1, (stats?.signups_30d ?? 0) / total) : 0} segments={10} />
        </GradientCard>

        <GradientCard tone="burn" style={styles.card}>
          <View style={styles.cardTop}>
            <ThemedText style={orraText.cardTitle}>Attivi</ThemedText>
            <OrraBadge label="7 gg" />
          </View>
          <ThemedText style={[orraText.cardFigure, styles.figure]} numberOfLines={1} adjustsFontSizeToFit>
            {num(stats?.active_7d)}
          </ThemedText>
          <ThemedText style={orraText.cardSub}>{stats ? `${total ? Math.round((active / total) * 100) : 0}% degli utenti` : ' '}</ThemedText>
          <DashedBar progress={total ? active / total : 0} segments={10} />
        </GradientCard>
      </View>

      <View style={styles.pills}>
        <StatPill icon="trendUp" label="Nuovi 7 gg" value={num(stats?.signups_7d)} />
        <StatPill icon="trash" label="Cancellati" value={num(stats?.deletions_30d)} unit={`/ ${num(stats?.deletions_total)}`} />
      </View>

      <OrraPanel
        title="Attività"
        subtitle={stats?.unread ? `${stats.unread} da leggere` : 'Iscrizioni e cancellazioni'}
        right={
          stats?.unread ? (
            <Pressable onPress={markRead} accessibilityRole="button" hitSlop={8} style={[styles.readBtn, gradientStyle('burn')]}>
              <ThemedText style={styles.readText}>Segna letto</ThemedText>
            </Pressable>
          ) : null
        }>
        <DarkSegmented<Filter>
          options={[
            { value: 'all', label: 'Tutto' },
            { value: 'signup', label: 'Iscrizioni' },
            { value: 'deletion', label: 'Cancellazioni' },
          ]}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setShown(PAGE);
          }}
        />

        {list.slice(0, shown).map((e) => (
          <EventRow key={e.id} event={e} />
        ))}
        {events && list.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={{ paddingHorizontal: 4 }}>
            Nessun evento.
          </ThemedText>
        ) : null}
        {list.length > shown ? (
          <Pressable onPress={() => setShown((n) => n + PAGE * 2)} accessibilityRole="button" hitSlop={8} style={styles.more}>
            <MonoLabel>{`Mostra altri · ${list.length - shown}`}</MonoLabel>
          </Pressable>
        ) : null}
      </OrraPanel>
    </View>
  );
}

function EventRow({ event }: { event: AdminEvent }) {
  const theme = useTheme();
  const signup = event.kind === 'signup';
  const who = event.name?.trim() || event.email || 'Utente';
  const d = event.details;
  const provider = d.provider === 'apple' ? 'Apple' : d.provider === 'google' ? 'Google' : null;
  const what = signup ? `Iscritto${provider ? ` con ${provider}` : ''}` : `Account eliminato${d.days_active != null ? ` dopo ${d.days_active} gg` : ''}`;
  const channels = d.backfill
    ? 'storico'
    : [event.push_sent_at ? 'push' : null, event.email_sent_at ? 'mail' : null].filter(Boolean).join(' + ') || (event.notify_error ? 'non inviata' : 'in invio');

  return (
    <PillRow
      onPress={event.user_exists ? () => router.push({ pathname: '/admin/user' as never, params: { id: event.user_id } }) : undefined}
      leading={
        <View style={[styles.eventIcon, gradientStyle(signup ? 'eat' : 'burn')]}>
          <Icon name={signup ? 'plus' : 'minus'} size={16} color="#FFFFFF" />
        </View>
      }
      title={
        <View style={styles.titleRow}>
          <ThemedText style={styles.rowTitle} numberOfLines={1}>
            {who}
          </ThemedText>
          {!event.read_at ? <View style={[styles.unread, { backgroundColor: signup ? theme.success : theme.danger }]} /> : null}
        </View>
      }
      subtitle={
        <ThemedText style={styles.rowSub} themeColor="textSecondary" numberOfLines={1}>
          {what}
          {event.name && event.email ? ` · ${event.email}` : ''}
        </ThemedText>
      }
      trailing={
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <MonoLabel style={{ fontSize: 9 }}>{when(event.created_at)}</MonoLabel>
          <MonoLabel style={{ fontSize: 8 }} color={theme.textTertiary}>
            {channels}
          </MonoLabel>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  cardsRow: { flexDirection: 'row', gap: Spacing.two },
  card: { flex: 1, gap: 6, minHeight: 168, justifyContent: 'space-between' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  figure: { marginTop: 4 },
  pills: { flexDirection: 'row', gap: Spacing.two },
  readBtn: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  readText: { color: '#FFFFFF', fontSize: 12, lineHeight: 15, fontWeight: '600' },
  eventIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  rowTitle: { fontSize: 15, lineHeight: 19, fontWeight: '600', flexShrink: 1 },
  rowSub: { fontSize: 12, lineHeight: 16 },
  unread: { width: 7, height: 7, borderRadius: 4 },
  more: { alignItems: 'center', paddingVertical: 8 },
});
