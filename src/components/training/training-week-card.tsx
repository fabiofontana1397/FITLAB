import { usePanelColor } from '@/hooks/use-panel-color';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MonoLabel } from '@/components/orra/orra';
import { Orra } from '@/constants/theme';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';
import { dayOfMonth, isToday, weekdayShort } from '@/lib/mock/dates';
import type { TrainingDayPlan } from '@/lib/planning/types';
import { hapticSelection, hapticToggle } from '@/lib/haptics';

export type TrainingWeekCardProps = {
  weekDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  isDayComplete: (date: string) => boolean;
  /** Tapping a day's circle marks every exercise scheduled that day done —
   * or undoes all of them when the day is already complete. */
  onToggleDayComplete: (date: string) => void;
  /** The planned session type for the date — only workout days get the
   * tappable check; rest days show a static moon. */
  dayType: (date: string) => TrainingDayPlan['type'] | undefined;
};

/** The Figma "Calendario settimanale": one card, seven columns of weekday,
 * date and a marker — on workout days a tappable filled dumbbell (orange
 * when the session is done, full ink when it is today, grey otherwise),
 * on rest days a non-interactive moon. */
export function TrainingWeekCard({ weekDates, selectedDate, onSelectDate, isDayComplete, onToggleDayComplete, dayType }: TrainingWeekCardProps) {
  const panel = usePanelColor();
  const theme = useTheme();
  return (
    // design-new (orra): the week on a dark capsule, the day picked a white pill.
    <View style={[styles.card, { backgroundColor: panel }]}>
      <View style={styles.row}>
        {weekDates.map((date) => {
          const selected = date === selectedDate;
          const complete = isDayComplete(date);
          const today = isToday(date);
          const type = dayType(date);
          return (
            <Pressable
              key={date}
              testID={`week-day-${date}`}
              onPress={() => {
                if (!selected) hapticSelection();
                onSelectDate(date);
              }}
              style={[styles.col, selected && { backgroundColor: Orra.pill }]}>
              <MonoLabel style={styles.weekday} color={selected ? Orra.inkOnPill : Orra.inactiveOnDark}>{weekdayShort(date)}</MonoLabel>
              <ThemedText style={[styles.date, { color: selected ? Orra.inkOnPill : Orra.textOnDark }]}>{dayOfMonth(date)}</ThemedText>
              {type === 'workout' ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    hapticToggle(!complete);
                    onSelectDate(date);
                    onToggleDayComplete(date);
                  }}
                  hitSlop={6}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: complete }}
                  accessibilityLabel={complete ? 'Allenamento fatto' : 'Segna allenamento come fatto'}
                  style={styles.marker}>
                  <Icon name="dumbbellFill" size={18} color={complete ? Orra.dot : selected ? Orra.inkOnPill : today ? Orra.textOnDark : '#636366'} />
                </Pressable>
              ) : type === 'rest' ? (
                <View style={styles.marker} accessibilityLabel="Giorno di riposo">
                  <Icon name="moon" size={14} color={selected ? Orra.inkOnPill : '#636366'} />
                </View>
              ) : type === 'cardio' ? (
                <View style={styles.marker} accessibilityLabel="Cardio">
                  <Icon name="running" size={15} color={selected ? Orra.inkOnPill : '#636366'} />
                </View>
              ) : (
                <View style={styles.marker} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Orra.panel,
    borderRadius: 26,
    padding: 6,
  },
  row: {
    flexDirection: 'row',
  },
  col: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 6,
    borderRadius: 999,
  },
  weekday: {
    fontSize: 9,
  },
  date: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '500',
  },
  marker: {
    marginTop: 3,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
