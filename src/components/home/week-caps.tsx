import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { usePlayValue } from '@/components/energy-guide/use-play-value';
import { GrowBar } from '@/components/motion/animated-fill';
import { MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { formatSignedKcal } from '@/lib/format-kcal';

export type WeekCapDay = {
  key: string;
  label: string;
  /** The day's balance (eaten − burned); null: nothing tracked yet. */
  balance: number | null;
  /** Drawn in orange (today on Home, the day off the mark in the guide). */
  accent?: boolean;
};

const TRACK_H = 96;

/**
 * design-new (orra): the week's balance as capsule bars — each day a light capsule filled in ink from the bottom by
 * how far it went, the accented day in orange, the figure above and the weekday under it. Shared by Home's
 * "Obiettivo settimanale" panel and its guide, so the guide shows exactly the chart Home does.
 * With `play` the fill waits for it (a carousel page); without, it grows in as on Home.
 */
export function WeekCaps({ days, play }: { days: WeekCapDay[]; play?: boolean }) {
  const theme = useTheme();
  const maxAbs = Math.max(1, ...days.map((d) => (d.balance == null ? 0 : Math.abs(d.balance))));
  return (
    <View style={styles.row}>
      {days.map((d, i) => {
        const tracked = d.balance != null;
        const fill = tracked ? Math.max(0.12, Math.abs(d.balance as number) / maxAbs) : 0;
        const fillStyle = [styles.fill, { backgroundColor: d.accent ? theme.accent : theme.text }];
        const height = Math.round(fill * TRACK_H);
        return (
          <View key={d.key} style={styles.col}>
            <ThemedText style={[styles.value, { color: tracked ? theme.text : 'transparent' }]} numberOfLines={1}>
              {tracked ? formatSignedKcal(d.balance as number) : '·'}
            </ThemedText>
            <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
              {play == null ? <GrowBar height={height} delay={200 + i * 45} style={fillStyle} /> : <PlayBar height={height} play={play} delay={i * 45} style={fillStyle} />}
            </View>
            <MonoLabel style={{ fontSize: 9 }} color={d.accent ? theme.text : theme.textSecondary}>
              {d.label}
            </MonoLabel>
          </View>
        );
      })}
    </View>
  );
}

function PlayBar({ height, play, delay, style }: { height: number; play: boolean; delay: number; style: object[] }) {
  const h = usePlayValue(height, play, delay);
  const animated = useAnimatedStyle(() => ({ height: h.value }));
  return <Animated.View style={[style, animated]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  value: { fontSize: 9, lineHeight: 12 },
  track: { width: '100%', maxWidth: 34, height: TRACK_H, borderRadius: 999, justifyContent: 'flex-end', overflow: 'hidden' },
  fill: { width: '100%', borderRadius: 999 },
});
