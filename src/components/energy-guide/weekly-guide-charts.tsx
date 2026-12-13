import { StyleSheet, View } from 'react-native';

import { CountUpText } from '@/components/energy-guide/count-up-text';
import { WeekCaps } from '@/components/home/week-caps';
import { ThemedText } from '@/components/themed-text';
import { type WeeklyExample } from '@/lib/energy-guide/weekly-example';
import { weekdayLetters } from '@/lib/i18n/locale';
import { formatSignedKcal } from '@/lib/format-kcal';

export type WeekGoalChartProps = {
  example: WeeklyExample;
  /** The balance of each of the seven days (kcal): the calm week or the rough one. */
  days: number[];
  play: boolean;
  /** Days drawn in orange (the day that went off the mark). */
  accent?: number[];
};

/**
 * Both pages of the weekly guide: Home's own "Obiettivo settimanale" panel on the example week — the week's running
 * total against its goal, and under it the capsule bars (WeekCaps, the very component Home draws), one per day.
 */
export function WeekGoalChart({ example, days, play, accent }: WeekGoalChartProps) {
  const total = days.reduce((a, b) => a + b, 0);
  const letters = weekdayLetters();
  return (
    <View
      accessible
      accessibilityLabel={`Esempio di settimana: ${days.map((d, i) => `${letters[i]} ${formatSignedKcal(d)} kcal`).join(', ')}.`}
      style={styles.root}>
      <View style={styles.goalRow}>
        <CountUpText value={total} play={play} delay={300} format={formatSignedKcal} style={styles.figure} />
        <ThemedText style={styles.unit} themeColor="textSecondary">
          / {formatSignedKcal(example.weeklyGoalKcal)} kcal
        </ThemedText>
      </View>
      <WeekCaps play={play} days={days.map((balance, i) => ({ key: String(i), label: letters[i], balance, accent: accent?.includes(i) }))} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  goalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  figure: { fontSize: 30, lineHeight: 34, fontWeight: '500', letterSpacing: -1 },
  unit: { fontSize: 13, lineHeight: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
