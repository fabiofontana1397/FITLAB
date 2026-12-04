import { Pressable, StyleSheet, View, useColorScheme } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hapticSelection } from '@/lib/haptics';
import { practicedActivities } from '@/lib/questionnaire/schema';
import { parseWeekPlan, toggleWeekPlan, weekPlanHas, type WeekActivity } from '@/lib/questionnaire/week-plan';

const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const KIND: Record<WeekActivity, { label: string; icon: IconName }> = {
  gym: { label: 'Pesi', icon: 'barbellLine' },
  running: { label: 'Corsa', icon: 'running' },
  sport: { label: 'Sport', icon: 'sportBall' },
};

/**
 * Which chips the planner offers: weights and run, for the ones practised. Other sports are not planned: the person
 * logs them with "Aggiungi allenamento" when they happen.
 */
export function weekKinds(activities: unknown): WeekActivity[] {
  const list = practicedActivities(activities);
  const kinds: WeekActivity[] = [];
  if (list.includes('gym')) kinds.push('gym');
  if (list.includes('running')) kinds.push('running');
  return kinds;
}

/** Every activity practised has at least one day (weights and running need theirs to be planned). */
export function weekPlanComplete(raw: unknown, activities: unknown): boolean {
  const plan = parseWeekPlan(raw);
  if (!plan) return false;
  return weekKinds(activities).every((k) => plan[k].length > 0);
}

/**
 * The person's week, one row per day: tap what they do that day — weights, a run, another sport (several on the same
 * day are fine: a double session); nothing ticked is a rest day. The plan puts each session on these days and the
 * diet gives those days their own calories (user-context.ts → training-days.ts / training-planner.ts).
 */
export function WeekPlanner({ value, activities, onChange }: { value: unknown; activities: unknown; onChange: (v: string[]) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const kinds = weekKinds(activities);
  const fill = dark ? theme.backgroundElement : '#FFFFFF';

  return (
    <View style={styles.list}>
      {DAYS.map((day, d) => {
        const any = kinds.some((k) => weekPlanHas(value, d, k));
        return (
          <View key={day} style={[styles.row, { backgroundColor: fill }]}>
            <View style={styles.dayCol}>
              <ThemedText type="smallBold">{day}</ThemedText>
              {any ? null : (
                <ThemedText type="caption" themeColor="textTertiary">
                  Riposo
                </ThemedText>
              )}
            </View>
            <View style={styles.chips}>
              {kinds.map((k) => {
                const on = weekPlanHas(value, d, k);
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      hapticSelection();
                      onChange(toggleWeekPlan(value, d, k));
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${day}: ${KIND[k].label}`}
                    style={({ pressed }) => [
                      styles.chip,
                      { backgroundColor: on ? theme.text : dark ? theme.backgroundSelected : theme.backgroundElement, transform: [{ scale: pressed ? 0.95 : 1 }] },
                    ]}>
                    <Icon name={KIND[k].icon} size={15} color={on ? theme.background : theme.textSecondary} />
                    <ThemedText type="caption" style={{ color: on ? theme.background : theme.text, fontWeight: '600' }}>
                      {KIND[k].label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, height: 56, borderRadius: Radius.large },
  dayCol: { width: 82, justifyContent: 'center' },
  chips: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: Radius.pill },
});
