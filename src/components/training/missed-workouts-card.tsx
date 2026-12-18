import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { DoneSwitch } from '@/components/training/done-switch';
import { FlatCard } from '@/components/ui/flat-card';
import { Icon } from '@/components/ui/icon';
import { Layout } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { appLocale } from '@/lib/i18n/locale';

export type MissedWorkout = {
  date: string;
  title: string;
  minutes: number;
  kcal: number;
  /** Just marked done from this card: listed a moment longer, so the switch is seen flipping, then it leaves. */
  done?: boolean;
};

export type MissedWorkoutsCardProps = {
  workouts: MissedWorkout[];
  /** Toggles the session of that day done / to do (trained but not tracked). */
  onRecover: (date: string) => void;
  /** Opens the session's sheet. */
  onOpen: (date: string) => void;
};

/** "Sab 24", short and capitalised. */
function dayLabel(date: string): string {
  const label = new Date(date).toLocaleDateString(appLocale(), { weekday: 'short', day: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * "Da recuperare": the planned workouts of the last days that were not done,
 * newest first, each with a small "Da fare | Fatto" switch (quieter than the day's session) that marks that day done (trained
 * but not tracked); a session marked done then leaves the card. A missed workout used
 * to be reachable only by finding its day in the week; this puts it in front
 * of the user, quietly, so today's workout stays the main thing on the page.
 * Renders nothing when there is nothing to catch up on.
 */
export function MissedWorkoutsCard({ workouts, onRecover, onOpen }: MissedWorkoutsCardProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  if (workouts.length === 0) return null;

  return (
    <FlatCard radius={20} style={styles.card}>
      <View style={styles.head}>
        <Icon name="refresh" size={15} color={theme.accent} />
        <ThemedText style={[styles.headLabel, { color: theme.accent }]} accessibilityRole="header">
          Da recuperare
        </ThemedText>
      </View>

      {workouts.map((workout, i) => (
        <Animated.View
          key={workout.date}
          exiting={reduceMotion ? undefined : FadeOut.duration(220)}
          layout={reduceMotion ? undefined : LinearTransition.duration(260)}
          style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}>
          <Pressable
            onPress={() => onOpen(workout.date)}
            accessibilityRole="button"
            accessibilityLabel={`Dettagli: ${workout.title}, ${dayLabel(workout.date)}`}
            style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
            <View style={styles.dayCol}>
              <ThemedText style={styles.day} themeColor="textSecondary">
                {dayLabel(workout.date)}
              </ThemedText>
            </View>
            <View style={styles.textCol}>
              <ThemedText style={styles.title} numberOfLines={1}>
                {workout.title}
              </ThemedText>
              <ThemedText style={styles.meta} themeColor="textSecondary">
                {workout.minutes} min · {workout.kcal} kcal
              </ThemedText>
            </View>
          </Pressable>

          <DoneSwitch
            compact
            done={!!workout.done}
            onChange={() => onRecover(workout.date)}
            title={`${workout.title} di ${dayLabel(workout.date)}`}
          />
        </Animated.View>
      ))}
    </FlatCard>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: Layout.cardPadding,
    paddingTop: 12,
    paddingBottom: 4,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 6,
  },
  headLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  open: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {
    opacity: 0.6,
  },
  dayCol: {
    width: 52,
  },
  day: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
  },
});
