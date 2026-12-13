import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { goalBandCopy } from '@/components/home/goal-band-copy';
import { BalanceStrip } from '@/components/home/balance-strip';
import { ThemedText } from '@/components/themed-text';
import { balanceCaption, goalBand } from '@/domain/calorie-balance';
import { useTheme } from '@/hooks/use-theme';
import type { DemoDay } from '@/lib/energy-guide/demo-example';
import { explain, type ExplainTone } from '@/lib/energy-guide/explain';
import { formatKcal, formatSignedKcal } from '@/lib/format-kcal';

export type FitLabChartDemoProps = {
  day: DemoDay;
  play: boolean;
  compact?: boolean;
  /** Kept for the carousel's signature: the flat strip is short enough that nothing needs shrinking. */
  overflowPx?: number;
};

/**
 * Last page: Home's own "Bilancio di oggi" strip (BalanceStrip, the flat row
 * of strips, unchanged) fed with the example's numbers, plus a running explanation of
 * what the strips and the green zone are saying right now.
 *
 * Until the page is first shown the strips are faded, so their own
 * entrance — the one they do on Home — starts when it comes into view.
 */
export function FitLabChartDemo({ day, play }: FitLabChartDemoProps) {
  const theme = useTheme();

  // The same reading Home builds: the balance against the goal, and the gap split into intake and burned.
  const band = useMemo(
    () => goalBand({ reading: day.reading, eatenKcal: day.eatenKcal, burnedKcal: day.burnedKcal, plannedEatenKcal: day.plannedEatenKcal, dayComplete: true }),
    [day]
  );
  const copy = goalBandCopy(band, { hasMeals: true, future: false });

  return (
    <View style={styles.root}>
      <BalanceStrip
        bare
        play={play}
        title="Bilancio di oggi"
        band={band}
        copy={copy}
        inactive={!play}
        value={formatSignedKcal(day.balanceKcal)}
        goalText={`${formatSignedKcal(day.goalKcal)} kcal`}
        accessibilityLabel={`Esempio del grafico di FitLab: bilancio ${formatSignedKcal(day.balanceKcal)} kcal, ${balanceCaption(day.reading)}. Obiettivo ${formatSignedKcal(day.goalKcal)} kcal. Bruciate ${formatKcal(day.burnedKcal)}, assunte ${formatKcal(day.eatenKcal)} kcal.`}
      />

      <View style={styles.notes}>
        {explain(day)
          .map((line) => (
            <View key={line.key} style={styles.note}>
              <View style={[styles.bullet, { backgroundColor: toneColor(line.tone, theme) }]} />
              <ThemedText style={styles.noteText} themeColor="textSecondary">
                {line.text}
              </ThemedText>
            </View>
          ))}
      </View>
    </View>
  );
}

function toneColor(tone: ExplainTone, theme: ReturnType<typeof useTheme>): string {
  switch (tone) {
    case 'burned':
      return theme.brandGreen;
    case 'goal':
      return theme.balanceGoalScale[2];
    case 'surplus':
      return theme.calorieSurplus;
    case 'deficit':
      return theme.calorieDeficit;
    default:
      return theme.text;
  }
}

const styles = StyleSheet.create({
  root: {
    gap: 14,
  },
  notes: {
    gap: 8,
  },
  note: {
    flexDirection: 'row',
    gap: 8,
  },
  bullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
});
