import { useEffect } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { averageDailySteps, stepsBucket } from '@/lib/health/steps';
import { localDay, type HealthProviderId } from '@/lib/health/types';
import { useHealthStore } from '@/store/health-store';

const NAME: Record<HealthProviderId, string> = { appleHealth: 'Apple Salute', healthConnect: 'Health Connect' };
/** 7426 → "7.426" (Intl in Italian leaves 4-digit numbers ungrouped). */
const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * On the "how many steps" question, once Apple Salute / Health Connect is linked (the screen before it, see
 * health-connect-screen.tsx): the real two-week average, and the matching answer picked. The answers stay below to
 * change it by hand. Nothing is shown without a link or with too few measured days.
 */
export function HealthSteps({ value, onChange }: { value: unknown; onChange: (value: string) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const provider = useHealthStore((s) => s.provider);
  const days = useHealthStore((s) => s.days);
  const avg = provider ? averageDailySteps(days, localDay(new Date())) : null;
  const bucket = avg ? stepsBucket(avg.average) : null;
  useEffect(() => {
    if (bucket && value == null) onChange(bucket);
  }, [bucket, value, onChange]);
  if (!provider || !avg) return null;

  return (
    <View
      style={[styles.row, { backgroundColor: dark ? theme.backgroundElement : '#FFFFFF' }]}
      accessible
      accessibilityLabel={`Da ${NAME[provider]}: media di ${avg.average} passi al giorno negli ultimi ${avg.days} giorni`}>
      <Icon name="heart" size={20} color={theme.text} />
      <View style={styles.text}>
        <ThemedText type="smallBold">{thousands(avg.average)} passi al giorno</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Media degli ultimi {avg.days} giorni da {NAME[provider]}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.large, marginBottom: Spacing.four },
  text: { flex: 1, gap: 2 },
});
