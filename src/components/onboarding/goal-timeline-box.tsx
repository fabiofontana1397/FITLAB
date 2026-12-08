import type { ReactNode } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { goalTimeline, type GoalSpeed } from '@/domain/goal-timeline';
import { useTheme } from '@/hooks/use-theme';

const SPEED_LABEL: Record<GoalSpeed, string> = { fast: 'Veloce', medium: 'Medio', slow: 'Lento' };
const SPEED_ICON = { fast: 'speedFast', medium: 'speedMedium', slow: 'speedSlow' } as const;
const kg = (n: number) => n.toFixed(1).replace('.', ',').replace(',0', '');

/**
 * Under the goal-weight ruler: how long the goal takes at the pace the plan will use, in three speeds, or why the
 * number is not a sensible goal (more than a year away, below a healthy weight, wrong direction).
 */
export function GoalTimelineBox({ answers }: { answers: Record<string, unknown> }) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const t = goalTimeline(answers);
  if (!t) return null;
  const fill = scheme === 'dark' ? theme.backgroundElement : '#FFFFFF';

  let head: string;
  let side: string | null = null;
  let body: string;
  let visual: ReactNode;
  switch (t.kind) {
    case 'reachable':
      head = SPEED_LABEL[t.speed];
      side = `${t.monthsMin}–${t.monthsMax} mesi`;
      body = `Circa ${kg(Math.abs(t.weeklyKg))} kg a settimana, verificati a ogni check-in.`;
      visual = <Icon name={SPEED_ICON[t.speed]} size={30} color={theme.text} />;
      break;
    case 'tooFar':
      head = 'Oltre un anno';
      body = `A un ritmo sano servirebbe più di un anno. Ti consiglio di partire da ${kg(t.intermediateKg)} kg: ci arrivi in circa 12 mesi.`;
      visual = <Icon name="speedSlow" size={30} color={theme.textSecondary} />;
      break;
    case 'underweight':
      head = 'Sotto il peso sano';
      body = `Per la tua altezza il peso sano parte da ${kg(t.minKg)} kg. Scegli un obiettivo da lì in su.`;
      visual = <Icon name="alert" size={24} color={theme.warning} />;
      break;
    case 'wrongSide':
      head = t.direction === 'down' ? 'Scegli un peso più basso' : 'Scegli un peso più alto';
      body = t.direction === 'down' ? 'Per perdere grasso il peso obiettivo deve essere sotto quello attuale.' : 'Per aumentare il peso obiettivo deve essere sopra quello attuale.';
      visual = <Icon name="alert" size={24} color={theme.warning} />;
      break;
    case 'maintain':
      head = 'Mantenimento';
      body = t.reason === 'sameWeight' ? 'Stesso peso di oggi: il piano punta a mantenerlo.' : 'Con questo obiettivo il piano mantiene il peso: il valore resta come riferimento.';
      visual = null;
      break;
  }

  return (
    <View style={[styles.box, { backgroundColor: fill }]} accessible accessibilityLabel={`${head}${side ? `, ${side}` : ''}. ${body}`}>
      {visual ? <View style={styles.visual}>{visual}</View> : null}
      <View style={styles.text}>
        <View style={styles.headRow}>
          <ThemedText type="smallBold">{head}</ThemedText>
          {side ? <ThemedText type="smallBold">{side}</ThemedText> : null}
        </View>
        <ThemedText type="caption" themeColor="textSecondary">
          {body}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.large, marginTop: Spacing.five },
  visual: { width: 36, alignItems: 'center' },
  text: { flex: 1, gap: 2 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
});
