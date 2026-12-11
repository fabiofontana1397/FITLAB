import { Pressable, StyleSheet, View } from 'react-native';

import { goalStripColors } from '@/components/home/goal-strip-colors';
import type { GoalBandCopy } from '@/components/home/goal-band-copy';
import { ArrowCircle, MonoLabel } from '@/components/orra/orra';
import { ThemedText } from '@/components/themed-text';
import type { GoalBand } from '@/domain/calorie-balance';
import { useTheme } from '@/hooks/use-theme';

const STRIPS = 31;

/**
 * design-new: the day's calorie balance as a single row of upright strips — the same colours as the old semi-ring
 * (deep green on the goal, fading out to orange at both ends), laid flat so it takes little room. Surplus on the
 * left, deficit on the right, an ink marker where the day stands. Header: the balance and the state chip.
 */
export function BalanceStrip({
  title,
  band,
  copy,
  value,
  goalText,
  inactive,
  onPress,
  onGoalPress,
  accessibilityLabel,
}: {
  title: string;
  band: GoalBand;
  copy: GoalBandCopy;
  value: string;
  goalText: string;
  inactive?: boolean;
  onPress: () => void;
  onGoalPress: () => void;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const colors = goalStripColors(STRIPS, band, theme, inactive);
  const tracked = !inactive && band.state !== 'missing';
  const markerIndex = Math.round(((band.position + 1) / 2) * (STRIPS - 1));
  const goalIndex = (STRIPS - 1) / 2;

  return (
    <View style={[styles.panel, { backgroundColor: theme.backgroundElevated }]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <ThemedText style={styles.title} numberOfLines={1}>
            {title}
          </ThemedText>
          <View style={styles.valueRow}>
            <ThemedText style={styles.value}>{value}</ThemedText>
            <ThemedText style={styles.unit} themeColor="textSecondary">
              kcal
            </ThemedText>
          </View>
        </View>
        <View style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
          <View style={[styles.chipDot, { backgroundColor: copy.tone === 'good' ? theme.success : copy.tone === 'warn' ? theme.accent : theme.textTertiary }]} />
          <MonoLabel style={{ fontSize: 9 }} color={theme.text}>
            {copy.badge}
          </MonoLabel>
        </View>
        <ArrowCircle label="Come leggere il bilancio" onPress={onPress} />
      </Pressable>

      <Pressable onPress={onPress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.strips}>
        {colors.map((c, i) => (
          <View key={i} style={[styles.strip, { backgroundColor: c, opacity: tracked ? 1 : 0.45 }, i === goalIndex && styles.goalStrip]} />
        ))}
        {tracked ? <View style={[styles.marker, { left: `${(markerIndex / (STRIPS - 1)) * 100}%`, backgroundColor: theme.text, borderColor: theme.backgroundElevated }]} /> : null}
      </Pressable>

      <View style={styles.labels}>
        <MonoLabel style={{ fontSize: 9 }}>Surplus</MonoLabel>
        <Pressable onPress={onGoalPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Obiettivo ${goalText}`}>
          <MonoLabel style={{ fontSize: 9 }} color={theme.text}>
            {`Obiettivo ${goalText}`}
          </MonoLabel>
        </Pressable>
        <MonoLabel style={{ fontSize: 9 }}>Deficit</MonoLabel>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 24, paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, lineHeight: 19, fontWeight: '500' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: { fontSize: 30, lineHeight: 34, fontWeight: '500', letterSpacing: -1 },
  unit: { fontSize: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, height: 28 },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  strips: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 30 },
  strip: { flex: 1, height: 20, borderRadius: 2 },
  goalStrip: { height: 28 },
  marker: { position: 'absolute', top: -1, width: 6, height: 32, marginLeft: -3, borderRadius: 3, borderWidth: 1.5 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
