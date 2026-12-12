import { useEffect, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, UIManager, View, useColorScheme } from 'react-native';

import { TimePicker } from '@/components/onboarding/time-picker';
import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TIME_REGEX, type Question } from '@/lib/questionnaire/schema';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

const MEAL: Record<string, { label: string; icon: IconName }> = {
  breakfastTime: { label: 'Colazione', icon: 'mealSun' },
  morningSnackTime: { label: 'Spuntino mattina', icon: 'mealSnack' },
  lunchTime: { label: 'Pranzo', icon: 'mealMidday' },
  afternoonSnackTime: { label: 'Spuntino pomeriggio', icon: 'mealSnack' },
  dinnerTime: { label: 'Cena', icon: 'mealMoon' },
  preSleepSnackTime: { label: 'Spuntino serale', icon: 'moon' },
};

/**
 * Every meal's time on one screen (instead of one question per meal): a row per meal with its time; tapping a row
 * opens a compact wheel under it (three rows), so every meal and the open wheel fit above Continua without scrolling. The usual times are filled in on arrival, so Continua is on and most people just go on.
 */
export function MealTimes({ questions, answers, onChange }: { questions: Question[]; answers: Record<string, unknown>; onChange: (id: string, value: string) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    for (const q of questions) {
      const v = answers[q.id];
      if (!(typeof v === 'string' && TIME_REGEX.test(v)) && q.placeholder) onChange(q.id, q.placeholder);
    }
    // only on arrival (and when the set of meals changes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions.map((q) => q.id).join()]);

  const toggle = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    setOpen((o) => (o === id ? null : id));
  };

  return (
    <View style={styles.list}>
      {questions.map((q) => {
        const meal = MEAL[q.id] ?? { label: q.label, icon: 'utensils' as IconName };
        const value = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : (q.placeholder ?? '');
        const isOpen = open === q.id;
        return (
          <View key={q.id} style={[styles.card, { backgroundColor: dark ? theme.backgroundElement : '#FFFFFF' }]}>
            <Pressable
              onPress={() => toggle(q.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={`${meal.label}, alle ${value}`}
              style={styles.row}>
              <Icon name={meal.icon} size={22} color={theme.text} />
              <ThemedText type="default" style={styles.label}>
                {meal.label}
              </ThemedText>
              <View style={[styles.time, { backgroundColor: isOpen ? theme.text : dark ? theme.backgroundSelected : theme.backgroundElement }]}>
                <ThemedText type="smallBold" style={{ color: isOpen ? theme.background : theme.text, fontVariant: ['tabular-nums'] }}>
                  {value}
                </ThemedText>
              </View>
            </Pressable>
            {isOpen ? (
              <View style={styles.picker}>
                <TimePicker value={value} onChange={(v) => onChange(q.id, v)} placeholder={q.placeholder} accessibilityLabel={meal.label} hint={false} size="compact" />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  card: { borderRadius: Radius.large, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, height: 54 },
  label: { flex: 1 },
  time: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: Radius.pill },
  picker: { paddingBottom: Spacing.two, paddingHorizontal: Spacing.two },
});
