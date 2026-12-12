import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { useCountUp } from '@/components/energy-guide/use-play-value';
import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { Orra } from '@/constants/theme';
import { usePanelColor } from '@/hooks/use-panel-color';

export type ConsistencyDay = {
  date: string;
  /** active: something done for the plan; idle: a past day with nothing; open: today, nothing yet; future: still to come. */
  state: 'active' | 'idle' | 'open' | 'future';
};

const WEEKDAYS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const IDLE = '#FFFFFF';
const FUTURE = 'rgba(255,255,255,0.08)';

/**
 * design-new (orra): the month's consistency, on a dark panel. The percentage of the month's days so far with
 * something done for the plan, the change against last month, and the month as a calendar of squares (Monday first):
 * orange when active, white when not, faint for the days still to come, today ringed while it is still open. The
 * squares pop in one after the other and the figure counts up.
 */
export function ConsistencyCard({
  monthLabel,
  days,
  leadingBlanks,
  percent,
  deltaPoints,
  onInfo,
}: {
  monthLabel: string;
  days: ConsistencyDay[];
  /** Empty cells before the 1st, so the 1st sits under its weekday. */
  leadingBlanks: number;
  percent: number;
  /** Points against last month; null when last month has nothing to compare. */
  deltaPoints: number | null;
  onInfo: () => void;
}) {
  const panel = usePanelColor();
  const reduceMotion = useReducedMotion();
  const shown = useCountUp(percent, true, 250);
  const cells: (ConsistencyDay | null)[] = [...Array.from({ length: leadingBlanks }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  const up = deltaPoints != null && deltaPoints >= 0;

  return (
    <Pressable onPress={onInfo} accessibilityRole="button" accessibilityLabel={`Costanza di ${monthLabel}: ${percent}%${deltaPoints != null ? `, ${deltaPoints >= 0 ? 'più' : 'meno'} ${Math.abs(deltaPoints)} punti rispetto al mese scorso` : ''}. Cosa significa`}>
      <View style={[styles.card, { backgroundColor: panel }]}>
        <View style={styles.head}>
          <View style={styles.titleRow}>
            <ThemedText style={styles.title}>Costanza</ThemedText>
            <Icon name="info" size={18} color="rgba(255,255,255,0.55)" />
          </View>
          <MonoLabel color="rgba(255,255,255,0.55)">{monthLabel}</MonoLabel>
        </View>

        <View style={styles.figureRow}>
          <View style={styles.figureLeft}>
            <Icon name="refresh" size={26} color={Orra.dot} />
            <ThemedText style={styles.figure}>{Math.round(shown)}</ThemedText>
            <ThemedText style={styles.percent}>%</ThemedText>
          </View>
          {deltaPoints != null ? (
            <View style={[styles.chip, { backgroundColor: up ? 'rgba(62,148,112,0.28)' : 'rgba(255,255,255,0.10)' }]}>
              <Icon name={up ? 'trendUp' : 'trendDown'} size={14} color={up ? '#8EE0A8' : 'rgba(255,255,255,0.8)'} />
              <ThemedText style={[styles.chipText, { color: up ? '#8EE0A8' : 'rgba(255,255,255,0.8)' }]}>{Math.abs(deltaPoints)}% vs mese scorso</ThemedText>
            </View>
          ) : null}
        </View>

        <View style={styles.grid}>
          <View style={styles.row}>
            {WEEKDAYS.map((w, i) => (
              <AppText key={i} style={styles.weekday}>
                {w}
              </AppText>
            ))}
          </View>
          {rows.map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((d, c) => {
                const i = r * 7 + c;
                if (!d) return <View key={i} style={styles.cell} />;
                const fill = d.state === 'active' ? Orra.dot : d.state === 'idle' ? IDLE : d.state === 'future' ? FUTURE : 'transparent';
                return (
                  <Animated.View
                    key={d.date}
                    entering={reduceMotion ? undefined : ZoomIn.delay(150 + i * 16).springify().damping(14).stiffness(200)}
                    style={[styles.cell, { backgroundColor: fill }, d.state === 'open' && styles.open]}
                  />
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.legend}>
          <AppText style={styles.legendText}>Inattivo</AppText>
          <View style={[styles.legendCell, { backgroundColor: IDLE }]} />
          <View style={[styles.legendCell, { backgroundColor: Orra.dot }]} />
          <AppText style={styles.legendText}>Attivo</AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 18, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '500', letterSpacing: -0.4, color: '#FFFFFF' },
  figureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  figureLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  figure: { fontSize: 54, lineHeight: 58, fontWeight: '500', letterSpacing: -2.2, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  percent: { marginLeft: -6, marginTop: 14, fontSize: 22, lineHeight: 26, color: 'rgba(255,255,255,0.6)' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 12, borderRadius: 15 },
  chipText: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  grid: { gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: MONO_FONT_FAMILY, fontSize: 9, letterSpacing: 1, color: 'rgba(255,255,255,0.45)' },
  cell: { flex: 1, aspectRatio: 1, borderRadius: 9 },
  open: { borderWidth: 2, borderColor: Orra.dot },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  legendText: { fontFamily: MONO_FONT_FAMILY, fontSize: 9, letterSpacing: 1, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase' },
  legendCell: { width: 12, height: 12, borderRadius: 3 },
});
