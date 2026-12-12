import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { useCountUp } from '@/components/energy-guide/use-play-value';
import { MonoLabel, OrraPanel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { MONO_FONT_FAMILY } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';

export type ConsistencyDay = {
  date: string;
  /** active: something done for the plan; idle: a past day with nothing; open: today, nothing yet; future: still to come. */
  state: 'active' | 'idle' | 'open' | 'future';
};

const WEEKDAYS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
/** How strong the text colour is on an idle day and on a day still to come. */
const IDLE_OPACITY = 0.16;
const FUTURE_OPACITY = 0.05;

/**
 * design-new (orra): the month's consistency, on the same light panel as the other Home boxes (title, sizes and
 * corners shared with them), kept compact: the figure on the left, the month's calendar of small squares on the right. The percentage of the month's days so far with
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
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const shown = useCountUp(percent, true, 250);
  const cells: (ConsistencyDay | null)[] = [...Array.from({ length: leadingBlanks }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  const up = deltaPoints != null && deltaPoints >= 0;

  return (
    <Pressable onPress={onInfo} accessibilityRole="button" accessibilityLabel={`Costanza di ${monthLabel}: ${percent}%${deltaPoints != null ? `, ${deltaPoints >= 0 ? 'più' : 'meno'} ${Math.abs(deltaPoints)} punti rispetto al mese scorso` : ''}. Cosa significa`}>
      <OrraPanel title="Costanza" subtitle={monthLabel} right={<Icon name="info" size={18} color={theme.textSecondary} />} style={styles.panel}>
        <View style={styles.body}>
          <View style={styles.left}>
            <View style={styles.figureRow}>
              <ThemedText style={styles.figure}>{Math.round(shown)}</ThemedText>
              <ThemedText style={styles.percent} themeColor="textSecondary">%</ThemedText>
            </View>
            {deltaPoints != null ? (
              <View style={styles.delta}>
                <Icon name={up ? 'trendUp' : 'trendDown'} size={13} color={up ? theme.success : theme.textSecondary} />
                <ThemedText style={[styles.deltaText, { color: up ? theme.success : theme.textSecondary }]}>{Math.abs(deltaPoints)}% vs mese scorso</ThemedText>
              </View>
            ) : null}
            <View style={styles.legend}>
              <View style={[styles.legendCell, { backgroundColor: theme.text, opacity: IDLE_OPACITY }]} />
              <MonoLabel style={styles.legendText}>Inattivo</MonoLabel>
              <View style={[styles.legendCell, { backgroundColor: theme.accent }]} />
              <MonoLabel style={styles.legendText}>Attivo</MonoLabel>
            </View>
          </View>

          <View style={styles.grid}>
            <View style={styles.row}>
              {WEEKDAYS.map((w, i) => (
                <AppText key={i} style={[styles.weekday, { color: theme.textSecondary }]}>
                  {w}
                </AppText>
              ))}
            </View>
            {rows.map((row, r) => (
              <View key={r} style={styles.row}>
                {row.map((d, c) => {
                  const i = r * 7 + c;
                  if (!d) return <View key={i} style={styles.cell} />;
                  const fill =
                    d.state === 'active'
                      ? { backgroundColor: theme.accent }
                      : d.state === 'idle'
                        ? { backgroundColor: theme.text, opacity: IDLE_OPACITY }
                        : d.state === 'future'
                          ? { backgroundColor: theme.text, opacity: FUTURE_OPACITY }
                          : { borderWidth: 1.5, borderColor: theme.accent };
                  return (
                    <Animated.View
                      key={d.date}
                      entering={reduceMotion ? undefined : ZoomIn.delay(150 + i * 12).springify().damping(16).stiffness(220)}
                      style={[styles.cell, fill]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </OrraPanel>
    </Pressable>
  );
}

const CELL = 15;
const GAP = 4;

const styles = StyleSheet.create({
  panel: { paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  body: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 },
  left: { flex: 1, minWidth: 0, gap: 6 },
  figureRow: { flexDirection: 'row', alignItems: 'baseline' },
  figure: { fontSize: 30, lineHeight: 34, fontWeight: '500', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  percent: { marginLeft: 2, fontSize: 15, lineHeight: 20 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deltaText: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  legendText: { fontSize: 9, marginRight: 6 },
  legendCell: { width: 9, height: 9, borderRadius: 2.5 },
  grid: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  weekday: { width: CELL, textAlign: 'center', fontFamily: MONO_FONT_FAMILY, fontSize: 9, lineHeight: 12 },
  cell: { width: CELL, height: CELL, borderRadius: 4 },
});
