import { StyleSheet, View, useColorScheme } from 'react-native';

import { AppTextInput } from '@/components/ui/app-text';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Question } from '@/lib/questionnaire/schema';

const MEAL: Record<string, { label: string; icon: IconName; example: string }> = {
  usualBreakfast: { label: 'Colazione', icon: 'mealSun', example: 'Es. yogurt, caffè e biscotti' },
  usualMorningSnack: { label: 'Spuntino mattina', icon: 'mealSnack', example: 'Es. un frutto' },
  usualLunch: { label: 'Pranzo', icon: 'mealMidday', example: 'Es. pasta al pomodoro' },
  usualAfternoonSnack: { label: 'Spuntino pomeriggio', icon: 'mealSnack', example: 'Es. frutta secca' },
  usualDinner: { label: 'Cena', icon: 'mealMoon', example: 'Es. pollo e verdure' },
  usualPreSleepSnack: { label: 'Spuntino serale', icon: 'moon', example: 'Es. latte' },
};

/**
 * "What do you usually eat" for every chosen meal on one screen (instead of one question per meal). All optional:
 * the planner leans on these to start from familiar foods (lib/planning/fitlab/pools.ts).
 */
export function UsualMeals({ questions, answers, onChange }: { questions: Question[]; answers: Record<string, unknown>; onChange: (id: string, value: string) => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  return (
    <View style={styles.list}>
      {questions.map((q) => {
        const meal = MEAL[q.id] ?? { label: q.label, icon: 'utensils' as IconName, example: '' };
        return (
          <View key={q.id} style={[styles.card, { backgroundColor: dark ? theme.backgroundElement : '#FFFFFF' }]}>
            <View style={styles.head}>
              <Icon name={meal.icon} size={18} color={theme.textSecondary} />
              <ThemedText type="smallBold" themeColor="textSecondary">
                {meal.label}
              </ThemedText>
            </View>
            <AppTextInput
              value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
              onChangeText={(v) => onChange(q.id, v)}
              placeholder={meal.example}
              placeholderTextColor={theme.textTertiary}
              accessibilityLabel={`Cosa mangi di solito a ${meal.label.toLowerCase()}`}
              returnKeyType="next"
              style={[styles.input, { color: theme.text, outlineStyle: 'none' } as object]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  card: { borderRadius: Radius.large, paddingHorizontal: Spacing.three, paddingTop: Spacing.two + 2, paddingBottom: Spacing.two, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { fontSize: 17, lineHeight: 22, paddingVertical: 6 },
});
